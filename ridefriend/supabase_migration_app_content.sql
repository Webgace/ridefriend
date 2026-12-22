-- ============================================================
-- Migração: textos e links da app editáveis pelo admin
-- ============================================================
-- Correr DEPOIS de supabase_migration_admin_and_banners.sql e de
-- supabase_migration_security_privacy.sql. Idempotente.
--
-- O que muda:
-- 1) app_content: textos por chave + língua. Uma linha substitui o texto que
--    vem na app; sem linha (ou apagando-a) volta o texto original.
--      'ride:sos_label', 'screens:login.title', ...  textos dos ecrãs
--      'legal.privacy', 'legal.terms', 'legal.support'  páginas (Markdown)
--    Línguas: 'pt' (todos os mercados em português excepto Brasil),
--    'pt-BR' e 'en'.
-- 2) app_config: novos links e leitura pública só dos contactos e links
--    públicos. 'admin_emails' continua visível apenas para admins.
-- 3) Fica registado quem fez a última alteração e quando.

BEGIN;

------------------------------------------------------------
-- 1) Quem alterou e quando (definido na BD, não pela app)
------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_content_edit()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := NOW();
  -- auth.uid() é NULL no SQL Editor. O ON DELETE SET NULL de updated_by
  -- também passa por aqui (sem ser INSERT) e tem de ser respeitado.
  IF TG_OP = 'INSERT' OR NEW.value IS DISTINCT FROM OLD.value THEN
    NEW.updated_by := auth.uid();
  ELSE
    NEW.updated_at := OLD.updated_at;
    IF NEW.updated_by IS NOT NULL THEN
      NEW.updated_by := OLD.updated_by;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

------------------------------------------------------------
-- 2) app_content
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_content (
  key        VARCHAR(120) NOT NULL,
  locale     VARCHAR(10)  NOT NULL,
  value      TEXT         NOT NULL,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_by UUID         REFERENCES public.users(id) ON DELETE SET NULL,
  PRIMARY KEY (key, locale),
  CONSTRAINT app_content_key_check    CHECK (key ~ '^[a-z]+[:.][A-Za-z0-9_.]+$'),
  CONSTRAINT app_content_locale_check CHECK (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  CONSTRAINT app_content_value_check  CHECK (btrim(value) <> '' AND length(value) <= 100000)
);

DROP TRIGGER IF EXISTS app_content_stamp_edit ON public.app_content;
CREATE TRIGGER app_content_stamp_edit
  BEFORE INSERT OR UPDATE ON public.app_content
  FOR EACH ROW EXECUTE FUNCTION public.stamp_content_edit();

ALTER TABLE public.app_content ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.app_content FROM anon, authenticated;
GRANT SELECT ON public.app_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.app_content TO authenticated;

-- Leitura sem login: o ecrã de entrada e as páginas legais precisam dos textos.
DROP POLICY IF EXISTS app_content_select_all ON public.app_content;
CREATE POLICY app_content_select_all
  ON public.app_content FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS app_content_insert_admin ON public.app_content;
CREATE POLICY app_content_insert_admin
  ON public.app_content FOR INSERT TO authenticated
  WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS app_content_update_admin ON public.app_content;
CREATE POLICY app_content_update_admin
  ON public.app_content FOR UPDATE TO authenticated
  USING (public.is_current_user_admin())
  WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS app_content_delete_admin ON public.app_content;
CREATE POLICY app_content_delete_admin
  ON public.app_content FOR DELETE TO authenticated
  USING (public.is_current_user_admin());

------------------------------------------------------------
-- 3) app_config: novos links + leitura pública por lista fechada
------------------------------------------------------------
INSERT INTO public.app_config (key, value) VALUES
  ('support_url',        NULL),
  ('delete_account_url', NULL),
  ('app_download_url',   NULL)
ON CONFLICT (key) DO NOTHING;

DROP TRIGGER IF EXISTS app_config_stamp_edit ON public.app_config;
CREATE TRIGGER app_config_stamp_edit
  BEFORE INSERT OR UPDATE ON public.app_config
  FOR EACH ROW EXECUTE FUNCTION public.stamp_content_edit();

GRANT SELECT ON public.app_config TO anon;

-- Lista do que é público, não do que é secreto: uma chave nova nasce privada.
DROP POLICY IF EXISTS app_config_select_public ON public.app_config;
CREATE POLICY app_config_select_public
  ON public.app_config FOR SELECT TO anon
  USING (key IN (
    'website_url', 'support_email', 'privacy_email', 'privacy_url',
    'terms_url', 'support_url', 'delete_account_url'
  ));

COMMIT;

-- ============================================================
-- Verificar:
--   SELECT key, locale, updated_at FROM public.app_content ORDER BY key, locale;
--   SELECT key, value FROM public.app_config ORDER BY key;
-- ============================================================
