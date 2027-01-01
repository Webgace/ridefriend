-- ============================================================
-- Migração: SOS enviado pelo servidor, com confirmação verdadeira
-- ============================================================
-- Correr DEPOIS de supabase_migration_rides.sql. Idempotente.
--
-- Até aqui a app dizia "SOS enviado. Ajuda a caminho." mesmo quando nada saía:
-- não podia escrever na caixa do contacto e a SMS precisava de chaves que as
-- versões publicadas não têm.
--
-- O que muda:
-- 1) send_sos()       — regista o SOS e avisa o telemóvel do contacto, se ele
--    for um contacto mútuo com a app. Sem GPS, avisa na mesma.
-- 2) get_sos_status() — diz se a Expo aceitou o aviso. A app só confirma com 'sent'.

BEGIN;

ALTER TABLE public.sos_events ALTER COLUMN lat DROP NOT NULL;
ALTER TABLE public.sos_events ALTER COLUMN lng DROP NOT NULL;
ALTER TABLE public.sos_events
  ADD COLUMN IF NOT EXISTS is_test         BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS push_request_id BIGINT;

-- A app passa a escrever só por send_sos().
DROP POLICY IF EXISTS sos_events_owner_all    ON public.sos_events;
DROP POLICY IF EXISTS sos_events_owner_select ON public.sos_events;
CREATE POLICY sos_events_owner_select ON public.sos_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.send_sos(
  p_contact_user_id UUID    DEFAULT NULL,
  p_lat             NUMERIC DEFAULT NULL,
  p_lng             NUMERIC DEFAULT NULL,
  p_test            BOOLEAN DEFAULT false
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me      UUID := auth.uid();
  v_from    public.users;
  v_to      public.users;
  v_en      BOOLEAN;
  v_id      UUID;
  v_request BIGINT;
  v_data    JSONB;
BEGIN
  SELECT * INTO v_from FROM public.users WHERE id = v_me;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sos_events (user_id, ride_id, lat, lng, is_test)
  VALUES (
    v_me,
    (SELECT r.id FROM public.rides r
      WHERE v_me IN (r.driver_id, r.passenger_id) AND r.status IN ('accepted', 'in_progress')
      ORDER BY r.status DESC, r.created_at DESC LIMIT 1),
    p_lat, p_lng, p_test)
  RETURNING id INTO v_id;

  SELECT * INTO v_to FROM public.users
   WHERE id = p_contact_user_id AND private.is_mutual_contact(v_me, id);
  IF NOT FOUND THEN RETURN v_id; END IF;

  v_en   := v_to.market_code = 'ng';
  v_data := jsonb_build_object(
    'type', CASE WHEN p_test THEN 'sos_test' ELSE 'sos_alert' END,
    'from_user_id', v_me, 'from_user_name', v_from.name, 'from_phone', v_from.phone,
    'lat', p_lat, 'lng', p_lng);

  -- Fica na caixa do contacto: aparece ao abrir a app, mesmo que o push falhe.
  IF NOT p_test THEN
    INSERT INTO public.notifications (user_id, type, payload, market_code)
    VALUES (v_to.id, 'sos_alert', v_data, v_to.market_code);
  END IF;

  IF v_to.expo_push_token IS NOT NULL THEN
    BEGIN
      v_request := net.http_post(
        url  := 'https://exp.host/--/api/v2/push/send',
        body := jsonb_build_object(
          'to', v_to.expo_push_token,
          'title', CASE WHEN p_test THEN CASE WHEN v_en THEN 'SOS test' ELSE 'Teste de SOS' END
                        ELSE 'SOS: ' || v_from.name END,
          'body', CASE
            WHEN p_test AND v_en THEN v_from.name || ' chose you as their emergency contact. This is only a test.'
            WHEN p_test THEN v_from.name || ' escolheu-te como contacto de emergência. É só um teste.'
            WHEN v_en THEN v_from.name || ' needs help. Open to see where they are.'
            ELSE v_from.name || ' precisa de ajuda. Abre para ver onde está.' END,
          'data', v_data, 'sound', 'default', 'priority', 'high', 'channelId', 'sos'));
      UPDATE public.sos_events SET push_request_id = v_request WHERE id = v_id;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'send_sos: %', SQLERRM; -- o registo do SOS mantém-se
    END;
  END IF;
  RETURN v_id;
END;
$$;

-- 'sent' = a Expo aceitou o aviso; 'pending' = ainda sem resposta; 'failed' = não saiu.
CREATE OR REPLACE FUNCTION public.get_sos_status(p_sos_id UUID)
RETURNS TEXT
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_request BIGINT;
  v_ok      BOOLEAN;
BEGIN
  SELECT push_request_id INTO v_request FROM public.sos_events
   WHERE id = p_sos_id AND user_id = auth.uid();
  IF v_request IS NULL THEN RETURN 'failed'; END IF;
  SELECT COALESCE(status_code = 200 AND content ~ '"status"\s*:\s*"ok"', false) INTO v_ok
    FROM net._http_response WHERE id = v_request;
  RETURN CASE WHEN v_ok IS NULL THEN 'pending' WHEN v_ok THEN 'sent' ELSE 'failed' END;
END;
$$;

REVOKE ALL ON FUNCTION public.send_sos(UUID, NUMERIC, NUMERIC, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_sos_status(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_sos(UUID, NUMERIC, NUMERIC, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_sos_status(UUID) TO authenticated;

COMMIT;
