-- ============================================================
-- Migração: pedidos de contacto (ver, aceitar, recusar)
-- ============================================================
-- Correr DEPOIS de supabase_migration_security_privacy.sql. Idempotente.
--
-- Um pedido é um contacto unilateral: alguém adicionou-nos e nós ainda não
-- adicionámos essa pessoa. Não há tabela de pedidos, só de recusas.
--
-- O que muda:
-- 1) list_contact_requests()   — quem nos adicionou (só nome e foto).
-- 2) accept_contact_request()  — adiciona essa pessoa; passa a ser mútuo.
-- 3) decline_contact_request() — recusa; quem pediu não é avisado.
-- 4) Remover um contacto conta como recusar, senão essa pessoa voltava logo a
--    aparecer como pedido.
-- 5) Adicionar o número de quem já tem conta liga logo o contacto. Antes só
--    ligava quando a pessoa se registava depois. Só conta um telefone
--    verificado no Supabase Auth.

BEGIN;

------------------------------------------------------------
-- 1) Recusas — sem acesso directo pela API, só pelas funções abaixo
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_request_declines (
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, requester_id)
);
CREATE INDEX IF NOT EXISTS contact_request_declines_requester_idx
  ON public.contact_request_declines (requester_id);

ALTER TABLE public.contact_request_declines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_request_declines FROM PUBLIC, anon, authenticated;

------------------------------------------------------------
-- 2) Listar pedidos recebidos (os recusados vêm no fim)
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_contact_requests()
RETURNS TABLE (
  requester_id UUID,
  name         VARCHAR,
  photo_url    TEXT,
  is_declined  BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.id, u.name, u.photo_url, d.user_id IS NOT NULL
    FROM public.contacts c
    JOIN public.users u ON u.id = c.user_id
    LEFT JOIN public.contact_request_declines d
      ON d.user_id = c.contact_user_id AND d.requester_id = c.user_id
   WHERE c.contact_user_id = auth.uid()
     AND NOT EXISTS (
       SELECT 1 FROM public.contacts mine
        WHERE mine.user_id = c.contact_user_id
          AND mine.contact_user_id = c.user_id
     )
   ORDER BY (d.user_id IS NOT NULL), c.created_at DESC
   LIMIT 100;
$$;

------------------------------------------------------------
-- 3) Aceitar
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_contact_request(
  p_requester_id UUID,
  p_group        public.contact_group
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me UUID := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.contacts
     WHERE user_id = p_requester_id AND contact_user_id = v_me
  ) THEN
    RAISE EXCEPTION 'contact_request_not_found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.contact_request_declines
   WHERE user_id = v_me AND requester_id = p_requester_id;

  -- Se já tínhamos o número desta pessoa sem conta ligada, aproveita essa linha
  -- (mantém o nome que lhe demos) em vez de criar um contacto repetido.
  UPDATE public.contacts mine
     SET contact_user_id = p_requester_id, group_type = p_group
    FROM public.users u
   WHERE u.id = p_requester_id
     AND mine.user_id = v_me
     AND mine.contact_user_id IS NULL
     AND mine.phone_normalized = public.normalize_phone(u.phone)
     AND NOT EXISTS (
       SELECT 1 FROM public.contacts x
        WHERE x.user_id = v_me AND x.contact_user_id = p_requester_id
     );

  INSERT INTO public.contacts (user_id, contact_user_id, group_type)
  VALUES (v_me, p_requester_id, p_group)
  ON CONFLICT (user_id, contact_user_id) DO NOTHING;
END;
$$;

------------------------------------------------------------
-- 4) Recusar
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decline_contact_request(p_requester_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.contacts
     WHERE user_id = p_requester_id AND contact_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'contact_request_not_found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.contact_request_declines (user_id, requester_id)
  VALUES (auth.uid(), p_requester_id)
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.list_contact_requests() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_contact_request(UUID, public.contact_group) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decline_contact_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_contact_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_contact_request(UUID, public.contact_group) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_contact_request(UUID) TO authenticated;

------------------------------------------------------------
-- 5) Remover um contacto = recusar o pedido que essa pessoa mantém
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decline_on_contact_delete()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Os JOIN a users evitam gravar recusas quando o contacto desaparece porque
  -- uma das contas foi eliminada.
  INSERT INTO public.contact_request_declines (user_id, requester_id)
  SELECT theirs.contact_user_id, theirs.user_id
    FROM public.contacts theirs
    JOIN public.users a ON a.id = theirs.user_id
    JOIN public.users b ON b.id = theirs.contact_user_id
   WHERE theirs.user_id = OLD.contact_user_id
     AND theirs.contact_user_id = OLD.user_id
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS contacts_decline_on_delete ON public.contacts;
CREATE TRIGGER contacts_decline_on_delete
  AFTER DELETE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.decline_on_contact_delete();

------------------------------------------------------------
-- 6) Ligar contactos por telefone também quando a conta já existe
------------------------------------------------------------
CREATE INDEX IF NOT EXISTS users_phone_normalized_idx
  ON public.users (public.normalize_phone(phone));

-- Utilizador cujo telefone, verificado no Supabase Auth, é p_norm.
CREATE OR REPLACE FUNCTION private.user_id_by_verified_phone(p_norm TEXT)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.id
    FROM public.users u
    JOIN auth.users au ON au.id = u.id
   WHERE length(p_norm) >= 6
     AND public.normalize_phone(u.phone) = p_norm
     AND au.phone_confirmed_at IS NOT NULL
     AND public.normalize_phone(au.phone::TEXT) = p_norm
   LIMIT 1;
$$;
REVOKE ALL ON FUNCTION private.user_id_by_verified_phone(TEXT) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.link_contact_to_existing_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID;
BEGIN
  IF NEW.contact_user_id IS NULL AND NEW.alias_phone IS NOT NULL THEN
    v_user := private.user_id_by_verified_phone(public.normalize_phone(NEW.alias_phone));
    IF v_user <> NEW.user_id THEN
      NEW.contact_user_id := v_user;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contacts_link_existing_user ON public.contacts;
CREATE TRIGGER contacts_link_existing_user
  BEFORE INSERT OR UPDATE OF alias_phone ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.link_contact_to_existing_user();

-- Mesma ligação quando a pessoa se regista ou verifica o telefone mais tarde.
CREATE OR REPLACE FUNCTION public.link_phantom_contacts_on_user_insert()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_norm TEXT := public.normalize_phone(NEW.phone);
BEGIN
  IF private.user_id_by_verified_phone(v_norm) IS DISTINCT FROM NEW.id THEN
    RETURN NULL;
  END IF;

  UPDATE public.contacts c
     SET contact_user_id = NEW.id
   WHERE c.contact_user_id IS NULL
     AND c.phone_normalized = v_norm
     AND c.user_id <> NEW.id
     AND NOT EXISTS (
       SELECT 1 FROM public.contacts x
        WHERE x.user_id = c.user_id AND x.contact_user_id = NEW.id
     );
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS users_link_phantom_contacts ON public.users;
CREATE TRIGGER users_link_phantom_contacts
  AFTER INSERT OR UPDATE OF phone ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.link_phantom_contacts_on_user_insert();

-- Contactos que já deviam estar ligados.
UPDATE public.contacts c
   SET contact_user_id = m.found
  FROM (
    SELECT id, private.user_id_by_verified_phone(phone_normalized) AS found
      FROM public.contacts
     WHERE contact_user_id IS NULL
  ) m
 WHERE c.id = m.id
   AND m.found IS NOT NULL
   AND m.found <> c.user_id
   AND NOT EXISTS (
     SELECT 1 FROM public.contacts x
      WHERE x.user_id = c.user_id AND x.contact_user_id = m.found
   );

COMMIT;
