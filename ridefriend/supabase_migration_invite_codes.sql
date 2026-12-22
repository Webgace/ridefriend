-- ============================================================
-- Migração: código de convite pessoal
-- ============================================================
-- Correr DEPOIS de supabase_migration_contact_requests.sql. Idempotente.
--
-- Cada utilizador tem um código. Quem o escreve na app envia UM pedido de
-- contacto ao dono do código, que continua a ter de o aceitar.
--
-- Contra pedidos indesejados:
-- - Trocar de código invalida logo o anterior.
-- - Cada pessoa só pode ter um pedido por destinatário. Uma recusa mantém-se,
--   mesmo que quem pediu apague o contacto e volte a tentar.
-- - No máximo 10 códigos por hora e 30 por dia, por utilizador.
-- - A app deixa de poder criar um contacto a partir do id interno de alguém
--   (os links de convite antigos mostravam-no). Só por código, telefone
--   verificado ou resposta a um pedido.

BEGIN;

------------------------------------------------------------
-- 1) Tabelas — sem acesso directo pela API
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invite_codes (
  user_id    UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  code       VARCHAR(8) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.invite_code_attempts (
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS invite_code_attempts_user_idx
  ON public.invite_code_attempts (user_id, created_at);

ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_code_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invite_codes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.invite_code_attempts FROM PUBLIC, anon, authenticated;

------------------------------------------------------------
-- 2) Gerar: 8 caracteres de 32 possíveis, sem 0/O nem 1/I
------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.random_invite_code()
RETURNS TEXT
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  -- Os bytes 0-5 e 9-10 de um UUID v4 são totalmente aleatórios.
  SELECT string_agg(
           substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', (get_byte(r.b, i) & 31) + 1, 1), '')
    FROM (SELECT uuid_send(gen_random_uuid()) AS b) r,
         unnest(ARRAY[0, 1, 2, 3, 4, 5, 9, 10]) AS i;
$$;
REVOKE ALL ON FUNCTION private.random_invite_code() FROM PUBLIC;

-- Devolve o meu código. Cria-o na primeira vez; com p_renew, troca-o.
CREATE OR REPLACE FUNCTION public.get_my_invite_code(p_renew BOOLEAN DEFAULT false)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me   UUID := auth.uid();
  v_code TEXT;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  LOOP
    IF NOT p_renew THEN
      SELECT code INTO v_code FROM public.invite_codes WHERE user_id = v_me;
      IF FOUND THEN RETURN v_code; END IF;
    END IF;
    BEGIN
      INSERT INTO public.invite_codes AS ic (user_id, code)
      VALUES (v_me, private.random_invite_code())
      ON CONFLICT (user_id) DO UPDATE
        SET code = EXCLUDED.code, created_at = NOW()
        WHERE p_renew
      RETURNING ic.code INTO v_code;
      IF v_code IS NOT NULL THEN RETURN v_code; END IF;
    EXCEPTION WHEN unique_violation THEN
      NULL; -- código já usado por outra pessoa: tenta outro
    END;
  END LOOP;
END;
$$;

------------------------------------------------------------
-- 3) Usar o código de outra pessoa
--    Devolve o estado em vez de dar erro: um erro anulava também o registo da
--    tentativa, e o limite deixava de contar códigos errados.
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.use_invite_code(
  p_code  TEXT,
  p_group public.contact_group
)
RETURNS TABLE (status TEXT, name VARCHAR)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me    UUID := auth.uid();
  v_owner UUID;
  v_name  VARCHAR;
  v_hour  INT;
  v_day   INT;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- Pedidos simultâneos do mesmo utilizador contam um de cada vez.
  PERFORM pg_advisory_xact_lock(hashtextextended('invite_code:' || v_me::TEXT, 0));

  DELETE FROM public.invite_code_attempts a
   WHERE a.user_id = v_me AND a.created_at < NOW() - INTERVAL '1 day';
  SELECT count(*) FILTER (WHERE a.created_at > NOW() - INTERVAL '1 hour'), count(*)
    INTO v_hour, v_day
    FROM public.invite_code_attempts a WHERE a.user_id = v_me;
  IF v_hour >= 10 OR v_day >= 30 THEN
    RETURN QUERY SELECT 'rate_limited'::TEXT, NULL::VARCHAR;
    RETURN;
  END IF;
  INSERT INTO public.invite_code_attempts (user_id) VALUES (v_me);

  SELECT u.id, u.name INTO v_owner, v_name
    FROM public.invite_codes ic
    JOIN public.users u ON u.id = ic.user_id
   WHERE ic.code = regexp_replace(upper(p_code), '[^A-Z0-9]', '', 'g');
  IF v_owner IS NULL THEN
    RETURN QUERY SELECT 'invalid'::TEXT, NULL::VARCHAR;
    RETURN;
  END IF;
  IF v_owner = v_me THEN
    RETURN QUERY SELECT 'own_code'::TEXT, NULL::VARCHAR;
    RETURN;
  END IF;

  -- Guarda o nome: o perfil só fica visível quando o pedido for aceite.
  INSERT INTO public.contacts (user_id, contact_user_id, group_type, alias_name)
  VALUES (v_me, v_owner, p_group, left(v_name, 80))
  ON CONFLICT (user_id, contact_user_id) DO NOTHING;
  DELETE FROM public.contact_request_declines d
   WHERE d.user_id = v_me AND d.requester_id = v_owner;

  RETURN QUERY SELECT
    CASE WHEN private.is_mutual_contact(v_me, v_owner) THEN 'connected' ELSE 'requested' END,
    v_name;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_invite_code(BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.use_invite_code(TEXT, public.contact_group) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_invite_code(BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.use_invite_code(TEXT, public.contact_group) TO authenticated;

------------------------------------------------------------
-- 4) contacts: a app não escolhe directamente a quem se liga
--    SECURITY INVOKER de propósito: as funções acima correm como dono e passam.
--    O prefixo "a_" faz correr antes de contacts_link_existing_user.
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_contact_user_id()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND NEW.contact_user_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.contact_user_id IS DISTINCT FROM OLD.contact_user_id) THEN
    RAISE EXCEPTION 'contact_user_id_not_allowed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contacts_a_guard_contact_user_id ON public.contacts;
CREATE TRIGGER contacts_a_guard_contact_user_id
  BEFORE INSERT OR UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.guard_contact_user_id();

COMMIT;
