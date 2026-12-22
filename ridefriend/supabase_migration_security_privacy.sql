-- ============================================================
-- Migração: segurança e privacidade (admin, consentimento, visibilidade)
-- ============================================================
-- Correr DEPOIS de supabase_setup_v2.sql e das migrações
-- admin_and_banners, phantom_contacts e social_auth. Idempotente.
--
-- O que muda:
-- 1) users: a app deixa de poder escrever is_admin, rating_avg e ride_count,
--    e só pode guardar um telefone já verificado pelo Supabase Auth.
-- 2) A promoção automática a admin usa o email verificado em auth.users,
--    nunca o email escrito pelo utilizador no perfil.
-- 3) Perfil, telefone e localização só são visíveis entre contactos MÚTUOS
--    (cada um adicionou o outro). Adicionar alguém = consentir que nos veja.
-- 4) users.location_visibility ('all' | 'family' | 'none') é aplicada na BD.
-- 5) As RPC nearby_* só respondem sobre o próprio utilizador.
--
-- Compatibilidade: contactos unilaterais existentes ficam "por confirmar" até
-- a outra pessoa também adicionar.

BEGIN;

------------------------------------------------------------
-- 0) Schema privado — não é exposto pela API do Supabase
------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

------------------------------------------------------------
-- 1) users: preferência de visibilidade da localização
------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS location_visibility VARCHAR(10) NOT NULL DEFAULT 'all';

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_location_visibility_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_location_visibility_check
    CHECK (location_visibility IN ('all', 'family', 'none'));

------------------------------------------------------------
-- 2) users: colunas que o cliente não pode escrever
------------------------------------------------------------

-- Verdadeiro se p_phone é o telefone verificado (OTP) do utilizador da sessão.
CREATE OR REPLACE FUNCTION private.is_my_verified_phone(p_phone TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users au
    WHERE au.id = auth.uid()
      AND au.phone_confirmed_at IS NOT NULL
      AND public.normalize_phone(au.phone::TEXT) = public.normalize_phone(p_phone)
  );
$$;
REVOKE ALL ON FUNCTION private.is_my_verified_phone(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_my_verified_phone(TEXT) TO authenticated;

-- SECURITY INVOKER de propósito: current_user tem de ser o role do pedido.
-- O service role e o SQL Editor não são afectados.
CREATE OR REPLACE FUNCTION public.guard_users_protected_columns()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_admin   := false;
    NEW.rating_avg := 0;
    NEW.ride_count := 0;
    -- Um telefone alheio ligaria o utilizador aos contactos de outra pessoa.
    IF NEW.phone IS NOT NULL AND NOT private.is_my_verified_phone(NEW.phone) THEN
      NEW.phone := NULL;
    END IF;
  ELSE
    NEW.is_admin   := OLD.is_admin;
    NEW.rating_avg := OLD.rating_avg;
    NEW.ride_count := OLD.ride_count;
    IF NEW.phone IS DISTINCT FROM OLD.phone
       AND NEW.phone IS NOT NULL
       AND NOT private.is_my_verified_phone(NEW.phone) THEN
      NEW.phone := OLD.phone;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- O prefixo "a_" garante que corre antes de users_ensure_admin_email
-- (os triggers BEFORE correm por ordem alfabética).
DROP TRIGGER IF EXISTS users_a_guard_protected_columns ON public.users;
CREATE TRIGGER users_a_guard_protected_columns
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_users_protected_columns();

------------------------------------------------------------
-- 3) Auto-admin: só com email verificado no Supabase Auth
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_admin_email()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM auth.users au
      JOIN public.app_config cfg ON cfg.key = 'admin_emails'
      CROSS JOIN LATERAL unnest(string_to_array(cfg.value, ',')) AS allowed(email)
     WHERE au.id = NEW.id
       AND au.email_confirmed_at IS NOT NULL
       AND trim(allowed.email) <> ''
       AND lower(au.email::TEXT) = lower(trim(allowed.email))
  ) THEN
    NEW.is_admin := true;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.is_current_user_admin() SET search_path = '';

-- A lista de emails de admin deixa de ser legível por todos.
DROP POLICY IF EXISTS app_config_select_all ON public.app_config;
CREATE POLICY app_config_select_all
  ON public.app_config FOR SELECT
  USING (
    auth.role() = 'authenticated'
    AND (key <> 'admin_emails' OR public.is_current_user_admin())
  );

------------------------------------------------------------
-- 4) Consentimento mútuo + visibilidade da localização
------------------------------------------------------------

-- Os dois adicionaram-se um ao outro.
CREATE OR REPLACE FUNCTION private.is_mutual_contact(p_viewer UUID, p_owner UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.contacts mine
      JOIN public.contacts theirs
        ON theirs.user_id = mine.contact_user_id
       AND theirs.contact_user_id = mine.user_id
     WHERE mine.user_id = p_viewer
       AND mine.contact_user_id = p_owner
  );
$$;

-- p_viewer pode ver a localização de p_owner. "family" refere-se ao grupo em
-- que o DONO da localização pôs o observador, não o contrário.
CREATE OR REPLACE FUNCTION private.can_see_location(p_viewer UUID, p_owner UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.contacts mine
      JOIN public.contacts theirs
        ON theirs.user_id = mine.contact_user_id
       AND theirs.contact_user_id = mine.user_id
      JOIN public.users owner_user ON owner_user.id = theirs.user_id
     WHERE mine.user_id = p_viewer
       AND mine.contact_user_id = p_owner
       AND (
         owner_user.location_visibility = 'all'
         OR (owner_user.location_visibility = 'family' AND theirs.group_type = 'family')
       )
  );
$$;

REVOKE ALL ON FUNCTION private.is_mutual_contact(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_see_location(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_mutual_contact(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_see_location(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS users_select_self_or_contact ON public.users;
CREATE POLICY users_select_self_or_contact ON public.users FOR SELECT
  USING (auth.uid() = id OR private.is_mutual_contact(auth.uid(), id));

DROP POLICY IF EXISTS locations_select_own_or_contact ON public.locations;
CREATE POLICY locations_select_own_or_contact ON public.locations FOR SELECT
  USING (auth.uid() = user_id OR private.can_see_location(auth.uid(), user_id));

------------------------------------------------------------
-- 5) RPC nearby_*: só sobre o próprio, só quem consentiu
--    São SECURITY DEFINER (ignoram RLS), por isso repetem as regras.
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nearby_drivers(
  p_user_id   UUID,
  p_radius_km NUMERIC
)
RETURNS TABLE (
  driver_id    UUID,
  name         VARCHAR,
  phone        VARCHAR,
  photo_url    TEXT,
  rating_avg   NUMERIC,
  group_type   contact_group,
  lat          DECIMAL,
  lng          DECIMAL,
  heading      NUMERIC,
  speed        NUMERIC,
  distance_km  NUMERIC,
  eta_minutes  NUMERIC
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  WITH me AS (
    SELECT lat, lng FROM public.locations
    WHERE user_id = p_user_id AND is_active = true
  )
  SELECT
    u.id, u.name, u.phone, u.photo_url, u.rating_avg, c.group_type,
    l.lat, l.lng, l.heading, l.speed,
    ROUND(
      (ST_DistanceSphere(ST_MakePoint(l.lng, l.lat), ST_MakePoint(me.lng, me.lat)) / 1000.0)::NUMERIC,
      2
    ) AS distance_km,
    ROUND(
      (ST_DistanceSphere(ST_MakePoint(l.lng, l.lat), ST_MakePoint(me.lng, me.lat)) / 1000.0 / 30.0 * 60.0)::NUMERIC,
      1
    ) AS eta_minutes
  FROM public.contacts c
  JOIN public.users u    ON u.id = c.contact_user_id AND u.is_driver = true
  JOIN public.locations l ON l.user_id = u.id AND l.is_active = true AND l.mode = 'driver'
  CROSS JOIN me
  WHERE c.user_id = p_user_id
    AND p_user_id = auth.uid()
    AND private.can_see_location(p_user_id, u.id)
    AND ST_DWithin(
      geography(ST_MakePoint(l.lng, l.lat)),
      geography(ST_MakePoint(me.lng, me.lat)),
      p_radius_km * 1000
    )
  ORDER BY distance_km ASC
  LIMIT 50;
$$;

CREATE OR REPLACE FUNCTION public.nearby_passengers(
  p_driver_id    UUID,
  p_origin_lat   NUMERIC,
  p_origin_lng   NUMERIC,
  p_dest_lat     NUMERIC,
  p_dest_lng     NUMERIC,
  p_radius_m     INT
)
RETURNS TABLE (
  passenger_id  UUID,
  name          VARCHAR,
  phone         VARCHAR,
  photo_url     TEXT,
  group_type    contact_group,
  lat           DECIMAL,
  lng           DECIMAL,
  detour_m      NUMERIC
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  WITH route AS (
    SELECT ST_MakeLine(
      ST_SetSRID(ST_MakePoint(p_origin_lng, p_origin_lat), 4326)::geometry,
      ST_SetSRID(ST_MakePoint(p_dest_lng,   p_dest_lat),   4326)::geometry
    ) AS line
  )
  SELECT
    u.id, u.name, u.phone, u.photo_url, c.group_type, l.lat, l.lng,
    ROUND(
      ST_Distance(geography(ST_MakePoint(l.lng, l.lat)), geography(route.line))::NUMERIC,
      0
    ) AS detour_m
  FROM public.contacts c
  JOIN public.users u    ON u.id = c.contact_user_id
  JOIN public.locations l ON l.user_id = u.id AND l.is_active = true AND l.mode = 'passenger'
  CROSS JOIN route
  WHERE c.user_id = p_driver_id
    AND p_driver_id = auth.uid()
    AND private.can_see_location(p_driver_id, u.id)
    AND ST_DWithin(
      geography(ST_MakePoint(l.lng, l.lat)),
      geography(route.line),
      p_radius_m
    )
  ORDER BY detour_m ASC
  LIMIT 50;
$$;

CREATE OR REPLACE FUNCTION public.nearby_passengers_at_stop(
  p_user_id  UUID,
  p_radius_m INT
)
RETURNS TABLE (
  passenger_id  UUID,
  name          VARCHAR,
  phone         VARCHAR,
  photo_url     TEXT,
  group_type    contact_group,
  lat           DECIMAL,
  lng           DECIMAL,
  distance_m    NUMERIC
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  WITH me AS (
    SELECT lat, lng FROM public.locations
    WHERE user_id = p_user_id AND is_active = true
  )
  SELECT
    u.id, u.name, u.phone, u.photo_url, c.group_type, l.lat, l.lng,
    ROUND(
      ST_DistanceSphere(ST_MakePoint(l.lng, l.lat), ST_MakePoint(me.lng, me.lat))::NUMERIC,
      0
    ) AS distance_m
  FROM public.contacts c
  JOIN public.users u    ON u.id = c.contact_user_id
  JOIN public.locations l ON l.user_id = u.id AND l.is_active = true AND l.mode = 'passenger'
  CROSS JOIN me
  WHERE c.user_id = p_user_id
    AND p_user_id = auth.uid()
    AND private.can_see_location(p_user_id, u.id)
    AND ST_DWithin(
      geography(ST_MakePoint(l.lng, l.lat)),
      geography(ST_MakePoint(me.lng, me.lat)),
      p_radius_m
    )
  ORDER BY distance_m ASC
  LIMIT 25;
$$;

REVOKE ALL ON FUNCTION public.nearby_drivers(UUID, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nearby_passengers(UUID, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.nearby_passengers_at_stop(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nearby_drivers(UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nearby_passengers(UUID, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nearby_passengers_at_stop(UUID, INT) TO authenticated;

COMMIT;

-- ============================================================
-- Pós-migração — rever à mão quem JÁ é admin (a migração não retira ninguém):
--   SELECT u.id, u.name, u.email AS email_perfil, au.email AS email_verificado
--     FROM public.users u LEFT JOIN auth.users au ON au.id = u.id
--    WHERE u.is_admin;
--   UPDATE public.users SET is_admin = false WHERE id = '...';
--
-- Telefones guardados antes desta migração que nunca foram verificados:
--   SELECT u.id, u.name, u.phone FROM public.users u
--     LEFT JOIN auth.users au ON au.id = u.id
--    WHERE u.phone IS NOT NULL AND au.phone_confirmed_at IS NULL;
-- ============================================================
