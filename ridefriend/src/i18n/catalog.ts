// Ficheiro: src/i18n/catalog.ts | Função: lista dos textos que o admin pode editar, por secção
import { AppLocale, bundledText, resources } from './resources';
import type { ContentLocale } from './overrides';

export interface CatalogEntry {
  key: string;
  section: string;
}

/** Páginas longas em Markdown; não têm texto original dentro da app. */
export const LEGAL_PAGES: { key: string; label: string }[] = [
  { key: 'legal.privacy', label: 'Política de privacidade' },
  { key: 'legal.terms', label: 'Termos de uso' },
  { key: 'legal.support', label: 'Página de suporte' },
];

const SCREEN_SECTIONS: Record<string, string> = {
  tabs: 'Menu e títulos',
  nav: 'Menu e títulos',
  header: 'Menu e títulos',
  login: 'Entrada na app',
  market: 'Entrada na app',
  onboarding: 'Criar perfil',
  network: 'Rede de contactos',
  edit_contact: 'Rede de contactos',
  contact_actions: 'Rede de contactos',
  add_contact: 'Adicionar contacto',
  invite: 'Convites',
  map: 'Mapa',
  history: 'Histórico',
  ride_item: 'Histórico',
  profile: 'Perfil e avaliações',
  rating: 'Perfil e avaliações',
  settings: 'Definições',
};

// A primeira regra que servir ganha.
const RIDE_SECTIONS: [RegExp, string][] = [
  [/^(sos_|emergency_)/, 'SOS e emergência'],
  [/^contact_request/, 'Pedidos de contacto'],
  [/^(invite_|use_code_)/, 'Convites'],
  [/^add_tab_/, 'Adicionar contacto'],
  [/^trip_/, 'Boleia em curso'],
  [/^map_/, 'Mapa'],
  [/^(driver_|deviation_)/, 'Início: motorista'],
  [/./, 'Início: passageiro'],
];

const COMMON_KEYS = ['cancel', 'confirm', 'save', 'close', 'back', 'error', 'success', 'info'];

// Existem nos ficheiros de língua mas nenhum ecrã os mostra: editá-los não teria efeito.
const UNUSED_RIDE_KEYS = new Set([
  'find_ride',
  'driver_label',
  'passengers',
  'pickup',
  'dropoff',
  'bus_stop',
  'bus_stops',
  'distance',
  'distance_unit_short',
  'distance_unit_short_m',
  'price',
  'arriving_soon',
  'here',
  'on_the_way',
  'arrived',
  'start_ride',
  'end_ride',
  'cancel_ride',
  'rate_driver',
  'rate_passenger',
  'no_passengers',
  'sos_confirm_action',
  'at_distance',
  'share_route',
  'sos_confirm_message',
  'map_recenter',
  'map_zoom_in',
  'map_filter_all',
  'map_filter_drivers',
  'map_legend_me',
  'map_legend_stop',
  'map_legend_radius',
  'map_no_location',
]);

function leafPaths(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [prefix + k] : leafPaths(v as object, `${prefix}${k}.`),
  );
}

export function buildCatalog(): CatalogEntry[] {
  const pt = resources['pt-AO'];
  return [
    ...leafPaths(pt.screens).map((path) => ({
      key: `screens:${path}`,
      section: SCREEN_SECTIONS[path.split('.')[0]] ?? 'Outros',
    })),
    ...leafPaths(pt.ride)
      .filter((path) => !UNUSED_RIDE_KEYS.has(path))
      .map((path) => ({
        key: `ride:${path}`,
        section: RIDE_SECTIONS.find(([rule]) => rule.test(path))?.[1] ?? 'Outros',
      })),
    ...COMMON_KEYS.map((path) => ({ key: `common:${path}`, section: 'Botões e palavras comuns' })),
  ];
}

const APP_LOCALE: Record<ContentLocale, AppLocale> = { pt: 'pt-PT', 'pt-BR': 'pt-BR', en: 'en-NG' };

/** Texto que vem com a app nesta língua; null se ela ainda usa o texto português. */
export function originalText(key: string, locale: ContentLocale): string | null {
  const own = bundledText(APP_LOCALE[locale], key);
  return locale === 'pt' ? own ?? bundledText('pt-AO', key) : own;
}

/** Marcas como {{name}}, que a app troca por valores reais. */
export function placeholdersIn(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(/\{\{\s*(\w+)\s*\}\}/g), (m) => m[1]))].sort();
}

/** Mensagem para o admin se o texto perdeu ou inventou marcas; null se estiver bem. */
export function placeholderProblem(original: string, edited: string): string | null {
  const expected = placeholdersIn(original);
  const found = placeholdersIn(edited);
  const missing = expected.filter((name) => !found.includes(name));
  const unknown = found.filter((name) => !expected.includes(name));
  const show = (names: string[]) => names.map((name) => `{{${name}}}`).join(', ');
  if (missing.length > 0) return `Falta ${show(missing)} no texto.`;
  if (unknown.length > 0) return `A app não conhece ${show(unknown)}.`;
  return null;
}
