-- ============================================================
-- Migração: eliminação de conta
-- ============================================================
-- Correr DEPOIS de supabase_migration_invite_codes.sql. Idempotente.
--
-- Até aqui "Eliminar conta" não apagava nada: não havia política de DELETE em
-- users, e um DELETE sem linhas visíveis não devolve erro.
--
-- O que muda:
-- 1) delete_my_account() — apaga a conta de quem chama, incluindo o login.
-- 2) Apagar um utilizador em Authentication > Users (pedidos feitos por email)
--    passa a apagar também o perfil e os dados.
-- 3) As boleias ficam no histórico da OUTRA pessoa, sem identidade e com
--    coordenadas aproximadas. Sem nenhum participante, são apagadas.
-- O resto (contactos, localização, avaliações, SOS, códigos) já tinha
-- ON DELETE CASCADE a partir de users.

BEGIN;

-- Falha já aqui, e não no telemóvel de um utilizador, se faltar a permissão.
DO $$
BEGIN
  IF NOT has_table_privilege(current_user, 'auth.users', 'DELETE') THEN
    RAISE EXCEPTION 'O role % não pode apagar em auth.users', current_user;
  END IF;
END;
$$;

------------------------------------------------------------
-- 1) rides: o participante pode desaparecer
--    (ON DELETE SET NULL já existia, mas o NOT NULL fazia-o falhar)
------------------------------------------------------------
ALTER TABLE public.rides ALTER COLUMN driver_id    DROP NOT NULL;
ALTER TABLE public.rides ALTER COLUMN passenger_id DROP NOT NULL;

------------------------------------------------------------
-- 2) Limpeza do que não sai por CASCADE
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_before_user_delete()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Notificações na caixa de outras pessoas com o nome ou a posição desta.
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
         status       = CASE WHEN status = 'completed' THEN status
                             ELSE 'cancelled'::public.ride_status END
   WHERE OLD.id IN (driver_id, passenger_id);
  RETURN OLD;
END;
$$;

-- Só depois de o utilizador sair: apagar uma boleia apaga as avaliações dela, e
-- isso actualiza rating_avg em users. Num BEFORE DELETE, o Postgres recusaria
-- ("tuple to be deleted was already modified").
CREATE OR REPLACE FUNCTION public.cleanup_after_user_delete()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.rides WHERE driver_id IS NULL AND passenger_id IS NULL;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS users_cleanup_before_delete ON public.users;
CREATE TRIGGER users_cleanup_before_delete
  BEFORE DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_before_user_delete();
DROP TRIGGER IF EXISTS users_cleanup_after_delete ON public.users;
CREATE TRIGGER users_cleanup_after_delete
  AFTER DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_after_user_delete();

-- Este trigger (setup_v2) corria com o role de quem apaga. Pelo dashboard esse
-- role não pode escrever em users e a eliminação falhava. Pela app, a média de
-- quem era avaliado nunca mudava, porque a RLS escondia a linha.
ALTER FUNCTION public.refresh_user_rating_avg() SECURITY DEFINER SET search_path = '';

------------------------------------------------------------
-- 3) O perfil depende do login
--    Também impede que um token ainda válido volte a criar o perfil depois de
--    a conta ser apagada. NOT VALID: não falha se já houver perfis sem login.
------------------------------------------------------------
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_id_auth_fkey;
ALTER TABLE public.users
  ADD CONSTRAINT users_id_auth_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;

------------------------------------------------------------
-- 4) Função chamada pela app. Não recebe id: só apaga a própria conta.
--    Repetir não dá erro (ex.: a rede caiu antes da resposta).
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_me UUID := auth.uid();
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.users WHERE id = v_me;
  DELETE FROM auth.users   WHERE id = v_me;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

COMMIT;

-- ============================================================
-- Pedido recebido por email: Supabase > Authentication > Users, procurar o
-- email da conta e escolher "Delete user". Os dados saem com o login.
--
-- Perfis antigos sem login (não saem dessa forma; rever à mão):
--   SELECT id, name, email FROM public.users u
--    WHERE NOT EXISTS (SELECT 1 FROM auth.users au WHERE au.id = u.id);
-- ============================================================
