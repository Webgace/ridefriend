-- ============================================================
-- Migração: boleias (pedir, aceitar, iniciar, terminar) e avisos à rede
-- ============================================================
-- Correr DEPOIS de supabase_migration_account_deletion.sql. Idempotente.
-- Voltar a correr account_deletion obriga a correr esta outra vez.
--
-- O que muda:
-- 1) A app deixa de escrever directamente em rides. Só pelas funções abaixo,
--    que verificam quem pode fazer o quê e em que estado.
-- 2) Um pedido vale 90 segundos. Cada passageiro só tem uma boleia aberta.
-- 3) notify_contacts() — "Estou aqui", partilhar rota e oferecer boleia. Até
--    aqui falhavam sempre: a app não pode escrever na caixa de outra pessoa.
-- 4) Os avisos passam a chegar ao telemóvel, enviados pela BD através da Expo
--    (extensão pg_net). Não é preciso ter o backend a correr.
-- 5) Só se avalia uma boleia terminada, e só a outra pessoa dessa boleia.
-- 6) rides e locations entram no Realtime, para a app actualizar na hora.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

------------------------------------------------------------
-- 1) rides: colunas novas; escrita só pelas funções
------------------------------------------------------------
ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS origin_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS dest_name   VARCHAR(120),
  ADD COLUMN IF NOT EXISTS expires_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS end_reason  VARCHAR(20);

ALTER TABLE public.rides DROP CONSTRAINT IF EXISTS rides_end_reason_check;
ALTER TABLE public.rides ADD CONSTRAINT rides_end_reason_check
  CHECK (end_reason IN ('declined', 'expired', 'passenger_cancelled', 'driver_cancelled'));

DROP POLICY IF EXISTS rides_passenger_insert    ON public.rides;
DROP POLICY IF EXISTS rides_participants_update ON public.rides;

------------------------------------------------------------
-- 2) Avisos: caixa de notificações + push
--    Um push que falhe nunca pode impedir uma boleia.
------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.send_push(
  p_to      UUID,
  p_title   TEXT,
  p_body    TEXT,
  p_data    JSONB,
  p_channel TEXT DEFAULT 'default',
  p_ttl     INT  DEFAULT 3600
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_token TEXT;
BEGIN
  SELECT expo_push_token INTO v_token FROM public.users WHERE id = p_to;
  IF v_token IS NULL THEN RETURN; END IF;
  PERFORM net.http_post(
    url  := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object(
      'to', v_token, 'title', p_title, 'body', p_body, 'data', p_data,
      'sound', 'default', 'priority', 'high', 'channelId', p_channel, 'ttl', p_ttl)
  );
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'send_push: %', SQLERRM;
END;
$$;

-- p_payload leva sempre from_user_id: é por ele que a eliminação de conta
-- encontra e apaga estes avisos.
CREATE OR REPLACE FUNCTION private.notify(
  p_to      UUID,
  p_from    UUID,
  p_type    TEXT,
  p_payload JSONB DEFAULT '{}'
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_market TEXT;
  v_en     BOOLEAN;
  v_from   TEXT;
  v_place  TEXT := NULLIF(p_payload->>'place', '');
  v_data   JSONB;
  v_title  TEXT;
  v_body   TEXT;
BEGIN
  SELECT market_code, market_code = 'ng' INTO v_market, v_en FROM public.users WHERE id = p_to;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT name INTO v_from FROM public.users WHERE id = p_from;

  v_data := p_payload || jsonb_build_object('from_user_id', p_from, 'from_user_name', v_from);
  INSERT INTO public.notifications (user_id, type, payload, market_code)
  VALUES (p_to, p_type, v_data, v_market);

  SELECT t.title, t.body INTO v_title, v_body
    FROM (VALUES
      ('ride_request', false, 'Pedido de boleia',
        v_from || COALESCE(' pede boleia até ' || v_place, ' pede-te boleia') || '.'),
      ('ride_request', true, 'Lift request',
        v_from || ' is asking for a lift' || COALESCE(' to ' || v_place, '') || '.'),
      ('ride_accepted', false, 'Boleia aceite', v_from || ' vai buscar-te.'),
      ('ride_accepted', true, 'Lift accepted', v_from || ' is coming to pick you up.'),
      ('ride_declined', false, 'Boleia recusada', v_from || ' não pode dar boleia agora.'),
      ('ride_declined', true, 'Lift declined', v_from || ' can''t give you a lift right now.'),
      ('ride_cancelled', false, 'Boleia cancelada', v_from || ' cancelou a boleia.'),
      ('ride_cancelled', true, 'Lift cancelled', v_from || ' cancelled the lift.'),
      ('ride_completed', false, 'Boleia terminada', 'Avalia a boleia com ' || v_from || '.'),
      ('ride_completed', true, 'Lift finished', 'Rate your lift with ' || v_from || '.'),
      ('ride_offer', false, 'Boleia disponível',
        v_from || ' pode dar-te boleia' || COALESCE(' até ' || v_place, '') || '. Abre a app para pedir.'),
      ('ride_offer', true, 'Lift available',
        v_from || ' can give you a lift' || COALESCE(' to ' || v_place, '') || '. Open the app to ask.'),
      ('route_shared', false, 'Rota partilhada',
        v_from || COALESCE(' vai para ' || v_place, ' vai sair de carro') || '. Podes pedir boleia.'),
      ('route_shared', true, 'Route shared',
        v_from || COALESCE(' is driving to ' || v_place, ' is about to drive') || '. You can ask for a lift.'),
      ('contact_waiting', false, 'Contacto à espera',
        v_from || ' está à espera' || COALESCE(' em ' || v_place, '') || '.'),
      ('contact_waiting', true, 'Contact waiting',
        v_from || ' is waiting' || COALESCE(' at ' || v_place, '') || '.')
    ) AS t(type, en, title, body)
   WHERE t.type = p_type AND t.en = v_en;

  IF v_title IS NOT NULL THEN
    PERFORM private.send_push(
      p_to, v_title, v_body, v_data || jsonb_build_object('type', p_type),
      p_ttl => CASE WHEN p_type = 'ride_request' THEN 90 ELSE 3600 END);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.send_push(UUID, TEXT, TEXT, JSONB, TEXT, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.notify(UUID, UUID, TEXT, JSONB) FROM PUBLIC;

------------------------------------------------------------
-- 3) Pedir boleia
------------------------------------------------------------
-- Fecha os pedidos sem resposta de quem chama (como passageiro ou motorista).
CREATE OR REPLACE FUNCTION private.expire_ride_requests(p_user UUID)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.rides
     SET status = 'cancelled', end_reason = 'expired', ended_at = NOW()
   WHERE p_user IN (driver_id, passenger_id)
     AND status = 'requested'
     AND COALESCE(expires_at, created_at + INTERVAL '90 seconds') <= NOW();
$$;
REVOKE ALL ON FUNCTION private.expire_ride_requests(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.request_ride(
  p_driver_id   UUID,
  p_origin_lat  NUMERIC,
  p_origin_lng  NUMERIC,
  p_origin_name TEXT DEFAULT NULL,
  p_dest_name   TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me   UUID := auth.uid();
  v_dest TEXT := NULLIF(left(trim(p_dest_name), 120), '');
  v_id   UUID;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  -- Dois toques seguidos contam um de cada vez.
  PERFORM pg_advisory_xact_lock(hashtextextended('ride:' || v_me::TEXT, 0));
  PERFORM private.expire_ride_requests(v_me);

  -- Mesma regra da lista de motoristas: contacto mútuo, a partilhar connosco.
  IF NOT private.can_see_location(v_me, p_driver_id) OR NOT EXISTS (
    SELECT 1 FROM public.locations
     WHERE user_id = p_driver_id AND is_active AND mode = 'driver'
  ) THEN
    RAISE EXCEPTION 'driver_unavailable';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.rides
     WHERE passenger_id = v_me AND status IN ('requested', 'accepted', 'in_progress')
  ) THEN
    RAISE EXCEPTION 'ride_already_open';
  END IF;
  IF (SELECT count(*) FROM public.rides
       WHERE passenger_id = v_me AND driver_id = p_driver_id
         AND created_at > NOW() - INTERVAL '1 hour') >= 5 THEN
    RAISE EXCEPTION 'too_many_requests';
  END IF;

  INSERT INTO public.rides (driver_id, passenger_id, origin_lat, origin_lng,
                            origin_name, dest_name, expires_at, market_code)
  SELECT p_driver_id, v_me, p_origin_lat, p_origin_lng,
         NULLIF(left(trim(p_origin_name), 120), ''), v_dest,
         NOW() + INTERVAL '90 seconds', u.market_code
    FROM public.users u WHERE u.id = v_me
  RETURNING id INTO v_id;

  PERFORM private.notify(p_driver_id, v_me, 'ride_request',
                         jsonb_build_object('ride_id', v_id, 'place', v_dest));
  RETURN v_id;
END;
$$;

------------------------------------------------------------
-- 4) Responder, iniciar, terminar, cancelar
--    accept | decline | start  — só o motorista
--    complete                  — qualquer um dos dois
--    cancel                    — o passageiro até a boleia começar; o motorista
--                                depois de aceitar e até começar
--    Repetir uma acção já feita não dá erro (ex.: a rede caiu na resposta).
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_ride(p_ride_id UUID, p_action TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me        UUID := auth.uid();
  v_ride      public.rides;
  v_is_driver BOOLEAN;
  v_target    public.ride_status;
  v_reason    TEXT;
BEGIN
  SELECT * INTO v_ride FROM public.rides
   WHERE id = p_ride_id AND v_me IN (driver_id, passenger_id)
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ride_not_found' USING ERRCODE = 'P0002';
  END IF;
  v_is_driver := v_ride.driver_id IS NOT DISTINCT FROM v_me;

  v_target := CASE p_action
    WHEN 'accept'   THEN 'accepted'
    WHEN 'decline'  THEN 'cancelled'
    WHEN 'start'    THEN 'in_progress'
    WHEN 'complete' THEN 'completed'
    WHEN 'cancel'   THEN 'cancelled'
  END;
  IF v_target IS NULL OR (p_action IN ('accept', 'decline', 'start') AND NOT v_is_driver) THEN
    RAISE EXCEPTION 'ride_action_not_allowed' USING ERRCODE = '42501';
  END IF;
  IF v_ride.status = v_target THEN RETURN; END IF;

  IF p_action IN ('accept', 'decline') AND v_ride.status = 'requested'
     AND COALESCE(v_ride.expires_at, v_ride.created_at + INTERVAL '90 seconds') <= NOW() THEN
    RAISE EXCEPTION 'ride_expired';
  END IF;
  IF NOT (CASE p_action
    WHEN 'accept'   THEN v_ride.status = 'requested'
    WHEN 'decline'  THEN v_ride.status = 'requested'
    WHEN 'start'    THEN v_ride.status = 'accepted'
    WHEN 'complete' THEN v_ride.status = 'in_progress'
    ELSE v_ride.status = 'accepted' OR (v_ride.status = 'requested' AND NOT v_is_driver)
  END) THEN
    RAISE EXCEPTION 'ride_state_changed';
  END IF;

  v_reason := CASE
    WHEN p_action = 'decline' THEN 'declined'
    WHEN p_action = 'cancel' AND v_is_driver THEN 'driver_cancelled'
    WHEN p_action = 'cancel' THEN 'passenger_cancelled'
  END;
  UPDATE public.rides
     SET status     = v_target,
         end_reason = v_reason,
         started_at = CASE WHEN v_target = 'in_progress' THEN NOW() ELSE started_at END,
         ended_at   = CASE WHEN v_target IN ('completed', 'cancelled') THEN NOW() END
   WHERE id = p_ride_id;

  IF v_target = 'completed' THEN
    UPDATE public.users SET ride_count = ride_count + 1
     WHERE id IN (v_ride.driver_id, v_ride.passenger_id);
  END IF;
  -- O início não avisa: os dois já estão juntos.
  IF v_target <> 'in_progress' THEN
    PERFORM private.notify(
      CASE WHEN v_is_driver THEN v_ride.passenger_id ELSE v_ride.driver_id END, v_me,
      CASE WHEN p_action = 'decline' THEN 'ride_declined' ELSE 'ride_' || v_target END,
      jsonb_build_object('ride_id', p_ride_id));
  END IF;
END;
$$;

------------------------------------------------------------
-- 5) As minhas boleias: abertas + terminadas há menos de 30 minutos
--    (para a app dizer porque acabou e pedir a avaliação).
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_rides()
RETURNS TABLE (
  id           UUID,
  role         TEXT,
  status       public.ride_status,
  end_reason   VARCHAR,
  other_id     UUID,
  other_name   VARCHAR,
  other_phone  VARCHAR,
  origin_lat   NUMERIC,
  origin_lng   NUMERIC,
  origin_name  VARCHAR,
  dest_name    VARCHAR,
  seconds_left INT,
  is_rated     BOOLEAN
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me UUID := auth.uid();
BEGIN
  PERFORM private.expire_ride_requests(v_me);
  RETURN QUERY
  SELECT r.id,
         CASE WHEN r.driver_id = v_me THEN 'driver' ELSE 'passenger' END,
         r.status, r.end_reason, o.id, o.name,
         CASE WHEN private.is_mutual_contact(v_me, o.id) THEN o.phone END,
         r.origin_lat, r.origin_lng, r.origin_name, r.dest_name,
         CASE WHEN r.status = 'requested'
              THEN ceil(extract(epoch FROM r.expires_at - NOW()))::INT END,
         EXISTS (SELECT 1 FROM public.ratings x WHERE x.ride_id = r.id AND x.rater_id = v_me)
    FROM public.rides r
    LEFT JOIN public.users o
      ON o.id = CASE WHEN r.driver_id = v_me THEN r.passenger_id ELSE r.driver_id END
   WHERE v_me IN (r.driver_id, r.passenger_id)
     AND (r.status IN ('requested', 'accepted', 'in_progress')
          OR r.ended_at > NOW() - INTERVAL '30 minutes')
   ORDER BY r.created_at
   LIMIT 50;
END;
$$;

------------------------------------------------------------
-- 6) Avisar a rede: contact_waiting | route_shared | ride_offer
--    p_user_ids NULL = todos os contactos mútuos. Devolve quantas pessoas têm
--    um telemóvel que pode receber o aviso. O mesmo aviso à mesma pessoa só
--    sai uma vez em 2 minutos.
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_contacts(
  p_type     TEXT,
  p_place    TEXT   DEFAULT NULL,
  p_user_ids UUID[] DEFAULT NULL
)
RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me    UUID := auth.uid();
  v_place TEXT := NULLIF(left(trim(p_place), 120), '');
  v_to    RECORD;
  v_count INT := 0;
BEGIN
  IF v_me IS NULL OR p_type NOT IN ('contact_waiting', 'route_shared', 'ride_offer') THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('notify:' || v_me::TEXT, 0));

  FOR v_to IN
    SELECT u.id, u.expo_push_token IS NOT NULL AS reachable
      FROM public.contacts c
      JOIN public.users u ON u.id = c.contact_user_id
     WHERE c.user_id = v_me
       AND (p_user_ids IS NULL OR u.id = ANY (p_user_ids))
       AND private.is_mutual_contact(v_me, u.id)
     LIMIT 200
  LOOP
    IF v_to.reachable THEN v_count := v_count + 1; END IF;
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM public.notifications n
       WHERE n.user_id = v_to.id AND n.type = p_type
         AND n.payload->>'from_user_id' = v_me::TEXT
         AND n.created_at > NOW() - INTERVAL '2 minutes'
    );
    PERFORM private.notify(v_to.id, v_me, p_type, jsonb_build_object('place', v_place));
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.request_ride(UUID, NUMERIC, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_ride(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_rides() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.notify_contacts(TEXT, TEXT, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_ride(UUID, NUMERIC, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_ride(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_rides() TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_contacts(TEXT, TEXT, UUID[]) TO authenticated;

------------------------------------------------------------
-- 7) Avaliações: antes, qualquer pessoa podia avaliar qualquer outra
------------------------------------------------------------
DROP POLICY IF EXISTS ratings_rater_insert ON public.ratings;
CREATE POLICY ratings_rater_insert ON public.ratings FOR INSERT
  WITH CHECK (
    auth.uid() = rater_id
    AND rated_id <> rater_id
    AND EXISTS (
      SELECT 1 FROM public.rides r
       WHERE r.id = ride_id AND r.status = 'completed'
         AND rater_id IN (r.driver_id, r.passenger_id)
         AND rated_id IN (r.driver_id, r.passenger_id)
    )
  );

------------------------------------------------------------
-- 8) Eliminação de conta: apaga também os nomes dos locais
--    (igual à de account_deletion, com origin_name, dest_name e ended_at)
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_before_user_delete()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.notifications
   WHERE payload->>'from_user_id' = OLD.id::TEXT
      OR payload->>'driver_id'    = OLD.id::TEXT
      OR payload->>'passenger_id' = OLD.id::TEXT;

  -- 2 casas decimais ≈ 1 km.
  UPDATE public.rides
     SET driver_id    = NULLIF(driver_id, OLD.id),
         passenger_id = NULLIF(passenger_id, OLD.id),
         origin_lat   = round(origin_lat, 2),
         origin_lng   = round(origin_lng, 2),
         dest_lat     = round(dest_lat, 2),
         dest_lng     = round(dest_lng, 2),
         origin_name  = NULL,
         dest_name    = NULL,
         ended_at     = COALESCE(ended_at, NOW()),
         status       = CASE WHEN status = 'completed' THEN status
                             ELSE 'cancelled'::public.ride_status END
   WHERE OLD.id IN (driver_id, passenger_id);
  RETURN OLD;
END;
$$;

------------------------------------------------------------
-- 9) Realtime. As regras de leitura (RLS) continuam a aplicar-se.
------------------------------------------------------------
DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['rides', 'locations'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$$;

COMMIT;

-- ============================================================
-- Ver se os avisos estão a sair (as respostas ficam cerca de 6 horas):
--   SELECT created, status_code, content FROM net._http_response
--    ORDER BY created DESC LIMIT 20;
-- "InvalidCredentials" quer dizer que faltam as chaves de push (FCM / APNs) no Expo.
-- ============================================================
