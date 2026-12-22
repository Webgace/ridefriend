// Ficheiro: src/services/inviteCodes.service.ts | Função: código de convite pessoal (obter, trocar, usar)
// As regras e os limites estão na BD, ver supabase_migration_invite_codes.sql.
import { supabase } from '@services/supabase';
import type { ContactGroup } from '../types';

export type UseCodeStatus = 'requested' | 'connected' | 'invalid' | 'own_code' | 'rate_limited';

export interface UseCodeResult {
  status: UseCodeStatus;
  /** Nome do dono do código; só existe em 'requested' e 'connected'. */
  name: string;
}

export async function getMyInviteCode(renew = false): Promise<string> {
  const { data, error } = await supabase.rpc('get_my_invite_code', { p_renew: renew } as never);
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Código de convite em falta.');
  return data as string;
}

export async function redeemInviteCode(code: string, group: ContactGroup): Promise<UseCodeResult> {
  const { data, error } = await supabase.rpc('use_invite_code', {
    p_code: code,
    p_group: group,
  } as never);
  if (error) throw new Error(error.message);
  const row = ((data ?? []) as Array<{ status: UseCodeStatus; name: string | null }>)[0];
  if (!row) throw new Error('Resposta vazia ao usar o código.');
  return { status: row.status, name: row.name ?? '' };
}
