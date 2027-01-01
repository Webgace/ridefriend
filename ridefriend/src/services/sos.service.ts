// Ficheiro: src/services/sos.service.ts | Função: enviar um SOS e saber se saiu; ver SOS recebidos
// O envio é feito pela BD: supabase_migration_sos.sql.
import { Platform } from 'react-native';
import { supabase } from '@services/supabase';
import type { EmergencyContact } from '@store/emergencyContactStore';

export interface Coords {
  lat: number;
  lng: number;
}

// Sem rede, um pedido pode ficar pendurado; num SOS é melhor passar logo à SMS.
const SEND_TIMEOUT_MS = 8_000;
const STATUS_ATTEMPTS = 6;
const STATUS_INTERVAL_MS = 1_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function sendAndConfirm(
  contact: EmergencyContact,
  coords: Coords | null,
  isTest: boolean,
  isExpired: () => boolean,
): Promise<boolean> {
  const { data: sosId, error } = await supabase.rpc('send_sos', {
    p_contact_user_id: contact.isExternal ? null : contact.id,
    p_lat: coords?.lat ?? null,
    p_lng: coords?.lng ?? null,
    p_test: isTest,
  } as never);
  if (error) throw new Error(error.message);
  if (contact.isExternal) return false;

  for (let i = 0; i < STATUS_ATTEMPTS && !isExpired(); i += 1) {
    const { data: status } = await supabase.rpc('get_sos_status', { p_sos_id: sosId } as never);
    if (status === 'sent') return true;
    if (status === 'failed') return false;
    await wait(STATUS_INTERVAL_MS);
  }
  return false;
}

/**
 * Regista o SOS e avisa o contacto pela app. Só devolve true com a confirmação
 * de que o aviso saiu; em caso de erro, demora ou dúvida devolve false. Nunca lança.
 */
export async function sendSos(
  contact: EmergencyContact,
  coords: Coords | null,
  isTest = false,
): Promise<boolean> {
  let expired = false;
  const timeout = wait(SEND_TIMEOUT_MS).then(() => {
    expired = true;
    return false;
  });
  try {
    return await Promise.race([sendAndConfirm(contact, coords, isTest, () => expired), timeout]);
  } catch (error) {
    console.warn('sendSos failed:', error);
    return false;
  }
}

export function mapsUrl({ lat, lng }: Coords): string {
  return `https://maps.google.com/?q=${lat},${lng}`;
}

export const telUrl = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Abre a SMS já escrita; quem a envia é o utilizador. Funciona sem internet. */
export function sosSmsUrl(
  phone: string,
  userName: string,
  coords: Coords | null,
  locale: string,
): string {
  const english = locale.startsWith('en');
  const help = english ? `${userName} needs help.` : `${userName} precisa de ajuda.`;
  const place = coords ? ` ${english ? 'Location' : 'Localização'}: ${mapsUrl(coords)}` : '';
  const separator = Platform.OS === 'ios' ? '&' : '?';
  const number = phone.replace(/[^\d+]/g, '');
  return `sms:${number}${separator}body=${encodeURIComponent(`RideFriend SOS: ${help}${place}`)}`;
}

export interface ReceivedSos {
  id: string;
  fromName: string;
  fromPhone: string | null;
  coords: Coords | null;
  createdAt: string;
}

const RECENT_MS = 12 * 60 * 60 * 1000;

/** SOS recebidos nas últimas 12 horas que ainda não foram vistos, do mais recente. */
export async function listReceivedSos(userId: string): Promise<ReceivedSos[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, payload, created_at')
    .eq('user_id', userId)
    .eq('type', 'sos_alert')
    .eq('is_read', false)
    .gte('created_at', new Date(Date.now() - RECENT_MS).toISOString())
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as {
    id: string;
    created_at: string;
    payload: {
      from_user_name?: string;
      from_phone?: string | null;
      lat?: number | null;
      lng?: number | null;
    };
  }[];
  return rows.map(({ id, created_at, payload: p }) => ({
    id,
    fromName: p.from_user_name ?? '',
    fromPhone: p.from_phone ?? null,
    coords: p.lat != null && p.lng != null ? { lat: Number(p.lat), lng: Number(p.lng) } : null,
    createdAt: created_at,
  }));
}

export async function markSosSeen(id: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true } as never)
    .eq('id', id);
  if (error) throw new Error(error.message);
}
