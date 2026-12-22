// Ficheiro: src/services/account.service.ts | Função: eliminação de conta
// Os dados são apagados na BD por delete_my_account() (ver supabase_migration_account_deletion.sql).
import { MMKV } from 'react-native-mmkv';
import { stopTracking } from '@services/location.service';
import { unsubscribeAll } from '@services/realtime.service';
import { supabase } from '@services/supabase';
import { useAuthStore } from '@store/authStore';
import { useEmergencyContactStore } from '@store/emergencyContactStore';

// Dados pessoais guardados no telemóvel, por ecrã.
const LOCAL_STORES = [
  'ridefriend-settings',
  'ridefriend-driver',
  'ridefriend-ratings',
  'ridefriend-ui',
  'ridefriend-weather',
];

/**
 * Elimina a conta do utilizador da sessão e limpa o telemóvel. Lança se a BD não
 * confirmar; nesse caso nada muda no telemóvel.
 */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);

  // A conta já não existe: nenhuma falha daqui para baixo pode parecer um erro.
  await stopTracking().catch(() => undefined);
  await unsubscribeAll().catch(() => undefined);
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  for (const id of LOCAL_STORES) {
    new MMKV({ id }).clearAll();
  }
  useEmergencyContactStore.getState().clearContact();
  await useAuthStore.getState().logout();
}
