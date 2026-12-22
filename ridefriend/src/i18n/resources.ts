// Ficheiro: src/i18n/resources.ts | Função: textos que vêm com a app, por língua
// O admin pode substituí-los (tabela app_content) — ver overrides.ts.
// Import all locale files
import ptAOCommon from './locales/pt-AO/common.json';
import ptAORide from './locales/pt-AO/ride.json';
import ptAOAuth from './locales/pt-AO/auth.json';
import ptAOErrors from './locales/pt-AO/errors.json';
import ptAOScreens from './locales/pt-AO/screens.json';

import ptBRCommon from './locales/pt-BR/common.json';
import ptBRRide from './locales/pt-BR/ride.json';
import ptBRAuth from './locales/pt-BR/auth.json';

import ptPTRide from './locales/pt-PT/ride.json';

import enNGCommon from './locales/en-NG/common.json';
import enNGRide from './locales/en-NG/ride.json';
import enNGAuth from './locales/en-NG/auth.json';
import enNGErrors from './locales/en-NG/errors.json';

export const resources = {
  'pt-AO': {
    common: ptAOCommon,
    ride: ptAORide,
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'pt-MZ': {
    common: ptAOCommon, // Herança pt-AO
    ride: ptAORide,
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'pt-CV': {
    common: ptAOCommon,
    ride: ptAORide,
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'pt-ST': {
    common: ptAOCommon,
    ride: ptAORide,
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'pt-TL': {
    common: ptAOCommon,
    ride: ptAORide,
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'pt-BR': {
    common: ptBRCommon,
    ride: ptBRRide,
    auth: ptBRAuth,
    errors: ptAOErrors, // Use default errors
  },
  'pt-PT': {
    common: ptAOCommon, // Use default
    ride: ptPTRide, // Only differences
    auth: ptAOAuth,
    errors: ptAOErrors,
    screens: ptAOScreens,
  },
  'en-NG': {
    common: enNGCommon,
    ride: enNGRide,
    auth: enNGAuth,
    errors: enNGErrors,
  },
};

export type AppLocale = keyof typeof resources;

export const NAMESPACES = ['common', 'ride', 'auth', 'errors', 'screens'] as const;

/** Texto original de 'ns:caminho' numa língua; null se ela não o tiver (usa então o de pt-AO). */
export function bundledText(locale: AppLocale, key: string): string | null {
  const colon = key.indexOf(':');
  let node: unknown = (resources[locale] as Record<string, unknown>)[key.slice(0, colon)];
  for (const part of key.slice(colon + 1).split('.')) {
    if (typeof node !== 'object' || node === null) return null;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : null;
}

/**
 * Cópia para entregar ao i18next: ele guarda o objecto que recebe e altera-o
 * quando se aplicam edições, o que apagaria os textos originais daqui.
 */
export function createResources(): typeof resources {
  return Object.fromEntries(
    Object.entries(resources).map(([locale, namespaces]) => [locale, { ...namespaces }]),
  ) as typeof resources;
}
