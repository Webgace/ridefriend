// Ficheiro: src/services/privacy.service.ts | Função: visibilidade da localização (users.location_visibility)
// A regra é aplicada na BD (RLS + RPC, ver supabase_migration_security_privacy.sql).
import { MMKV } from 'react-native-mmkv';
import { supabase } from '@services/supabase';

export type LocationVisibility = 'all' | 'family' | 'none';

const STORAGE = new MMKV({ id: 'ridefriend-settings' });
// Versões antigas só guardavam a escolha aqui, sem a aplicar.
const LEGACY_KEY = 'settings.privacy';

function isVisibility(value: unknown): value is LocationVisibility {
  return value === 'all' || value === 'family' || value === 'none';
}

export async function saveLocationVisibility(
  userId: string,
  value: LocationVisibility,
): Promise<void> {
  // O .select() confirma que a linha foi mesmo alterada: com RLS, um UPDATE sem
  // linhas visíveis não devolve erro.
  const { data, error } = await supabase
    .from('users')
    .update({ location_visibility: value } as never)
    .eq('id', userId)
    .select('id')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Preferência de privacidade não guardada.');
  STORAGE.delete(LEGACY_KEY);
}

/**
 * Envia para a BD a escolha feita numa versão antiga da app. Só envia opções
 * restritivas: 'all' era o valor por omissão e podia alargar a visibilidade
 * escolhida entretanto noutro telemóvel.
 */
export async function migrateLegacyLocationVisibility(userId: string): Promise<void> {
  const legacy = STORAGE.getString(LEGACY_KEY);
  if (legacy === undefined) return;
  if (legacy === 'family' || legacy === 'none') {
    await saveLocationVisibility(userId, legacy);
    return;
  }
  STORAGE.delete(LEGACY_KEY);
}

export async function loadLocationVisibility(userId: string): Promise<LocationVisibility> {
  await migrateLegacyLocationVisibility(userId);
  const { data, error } = await supabase
    .from('users')
    .select('location_visibility')
    .eq('id', userId)
    .single();
  if (error) throw new Error(error.message);
  const value = (data as { location_visibility?: unknown } | null)?.location_visibility;
  if (!isVisibility(value)) throw new Error('Preferência de privacidade inválida.');
  return value;
}
