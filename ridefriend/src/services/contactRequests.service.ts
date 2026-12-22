// Ficheiro: src/services/contactRequests.service.ts | Função: pedidos de contacto recebidos (listar, aceitar, recusar)
// Um pedido é alguém que nos adicionou e que ainda não adicionámos. As regras estão na
// BD, ver supabase_migration_contact_requests.sql.
import { supabase } from '@services/supabase';
import type { ContactGroup } from '../types';

export interface ContactRequest {
  requesterId: string;
  name: string;
  photoUrl: string | null;
  isDeclined: boolean;
}

interface RequestRow {
  requester_id: string;
  name: string;
  photo_url: string | null;
  is_declined: boolean;
}

export async function listContactRequests(): Promise<ContactRequest[]> {
  const { data, error } = await supabase.rpc('list_contact_requests');
  if (error) throw new Error(error.message);
  return ((data ?? []) as RequestRow[]).map((r) => ({
    requesterId: r.requester_id,
    name: r.name,
    photoUrl: r.photo_url,
    isDeclined: r.is_declined,
  }));
}

export async function acceptContactRequest(
  requesterId: string,
  group: ContactGroup,
): Promise<void> {
  const { error } = await supabase.rpc('accept_contact_request', {
    p_requester_id: requesterId,
    p_group: group,
  } as never);
  if (error) throw new Error(error.message);
}

export async function declineContactRequest(requesterId: string): Promise<void> {
  const { error } = await supabase.rpc('decline_contact_request', {
    p_requester_id: requesterId,
  } as never);
  if (error) throw new Error(error.message);
}
