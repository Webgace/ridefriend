// Ficheiro: src/config/publicLinks.ts | Função: links públicos (privacidade, termos, apoio) com valor de reserva
// O admin pode mudar cada link em app_config; sem valor válido, abre a página publicada a partir de site/.

const SITE_URL = 'https://webgace.github.io/ridefriend/';

const DEFAULT_LINKS = {
  website_url: SITE_URL,
  privacy_url: `${SITE_URL}privacidade/`,
  terms_url: `${SITE_URL}termos/`,
  support_url: `${SITE_URL}apoio/`,
} as const;

export type PublicLinkKey = keyof typeof DEFAULT_LINKS;

export function publicLink(
  config: Partial<Record<string, string | null>>,
  key: PublicLinkKey,
): string {
  const value = config[key]?.trim();
  return value && /^https:\/\/\S+$/i.test(value) ? value : DEFAULT_LINKS[key];
}
