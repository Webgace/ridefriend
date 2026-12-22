// Ficheiro: src/services/content.service.ts | Função: textos editados pelo admin (tabela app_content)
// Os textos dos ecrãs ficam guardados no telemóvel para aparecerem logo no arranque e sem rede.
import { MMKV } from 'react-native-mmkv';
import i18n from '@i18n/index';
import { applyContentOverrides, ContentLocale, ContentRow } from '@i18n/overrides';
import { supabase } from '@services/supabase';

const STORAGE = new MMKV({ id: 'ridefriend-content' });
const CACHE_KEY = 'content.texts';
const PAGE_SIZE = 1000; // limite de linhas por pedido do Supabase
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

let lastRefreshAt = 0;

/** Aplica os textos guardados da última vez. Chamar depois de initI18n(). */
export function applyCachedContent(): void {
  const raw = STORAGE.getString(CACHE_KEY);
  if (!raw) return;
  try {
    applyContentOverrides(i18n, JSON.parse(raw) as ContentRow[]);
  } catch {
    STORAGE.delete(CACHE_KEY);
  }
}

/** Lê todos os textos de ecrã editados e aplica-os. Lança erro se falhar. */
export async function refreshContent(): Promise<ContentRow[]> {
  const rows: ContentRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('app_content')
      .select('key, locale, value')
      .like('key', '%:%')
      .order('key')
      .order('locale')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as ContentRow[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  lastRefreshAt = Date.now();

  const serialized = JSON.stringify(rows);
  if (serialized !== (STORAGE.getString(CACHE_KEY) ?? '[]')) {
    STORAGE.set(CACHE_KEY, serialized);
    applyContentOverrides(i18n, rows);
  }
  return rows;
}

/** Para o arranque e o regresso à app: sem erros e sem repetir pedidos seguidos. */
export async function refreshContentIfStale(): Promise<void> {
  if (Date.now() - lastRefreshAt < REFRESH_INTERVAL_MS) return;
  await refreshContent().catch(() => null); // sem rede ficam os textos guardados
}

export async function loadContentValue(key: string, locale: ContentLocale): Promise<string | null> {
  const { data, error } = await supabase
    .from('app_content')
    .select('value')
    .eq('key', key)
    .eq('locale', locale)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { value: string } | null)?.value ?? null;
}

/** Só admins (RLS). `null` apaga a edição e repõe o texto original. */
export async function saveContentValue(
  key: string,
  locale: ContentLocale,
  value: string | null,
): Promise<void> {
  const table = supabase.from('app_content');
  // O select() confirma a escrita: sem permissão, um DELETE não dá erro, só não apaga nada.
  const { data, error } =
    value === null
      ? await table.delete().eq('key', key).eq('locale', locale).select('key')
      : await table
          .upsert({ key, locale, value } as never, { onConflict: 'key,locale' })
          .select('key');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('Alteração não guardada.');
}
