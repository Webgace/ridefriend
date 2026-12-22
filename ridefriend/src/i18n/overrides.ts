// Ficheiro: src/i18n/overrides.ts | Função: aplica por cima dos textos da app os que o admin editou
import type { i18n as I18n } from 'i18next';
import { AppLocale, bundledText, NAMESPACES, resources } from './resources';

/**
 * Línguas em que o admin escreve. 'pt' serve todos os mercados em português
 * excepto o Brasil.
 */
export type ContentLocale = 'pt' | 'pt-BR' | 'en';

export interface ContentRow {
  key: string;
  locale: string;
  value: string;
}

type Tree = { [key: string]: string | Tree };

export function contentLocaleFor(appLocale: string): ContentLocale {
  if (appLocale === 'pt-BR') return 'pt-BR';
  return appLocale.startsWith('en') ? 'en' : 'pt';
}

function setPath(tree: Tree, path: string[], value: string): void {
  const [head, ...rest] = path;
  if (rest.length === 0) {
    tree[head] = value;
    return;
  }
  const child: Tree = { ...(tree[head] as Tree | undefined) };
  tree[head] = child;
  setPath(child, rest, value);
}

/**
 * Recalcula todos os textos a partir dos originais, para que um texto reposto
 * pelo admin volte mesmo ao original. Só contam chaves que existem na app: as
 * páginas legais e chaves de outras versões são ignoradas.
 */
export function applyContentOverrides(i18n: I18n, rows: ContentRow[]): void {
  const known = rows.filter((row) => bundledText('pt-AO', row.key) !== null);
  for (const appLocale of Object.keys(resources) as AppLocale[]) {
    const locale = contentLocaleFor(appLocale);
    const bundles = resources[appLocale] as Partial<Record<string, Tree>>;
    for (const ns of NAMESPACES) {
      const merged: Tree = { ...bundles[ns] };
      for (const row of known) {
        if (row.locale !== locale || !row.key.startsWith(`${ns}:`)) continue;
        setPath(merged, row.key.slice(ns.length + 1).split('.'), row.value);
      }
      // Retirar primeiro: um texto que só existia por edição tem de desaparecer.
      i18n.removeResourceBundle(appLocale, ns);
      i18n.addResourceBundle(appLocale, ns, merged);
    }
  }
}
