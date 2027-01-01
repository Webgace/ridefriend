// Ficheiro: src/services/rides.service.ts | Função: pedir e gerir boleias, avisar a rede
// Quem pode fazer o quê, e quando, é decidido na BD: supabase_migration_rides.sql.
import { supabase } from '@services/supabase';
import type { RideStatus } from '../types';

export type RideRole = 'driver' | 'passenger';
export type RideAction = 'accept' | 'decline' | 'start' | 'complete' | 'cancel';
export type RideEndReason = 'declined' | 'expired' | 'passenger_cancelled' | 'driver_cancelled';
export type NetworkAlert = 'contact_waiting' | 'route_shared' | 'ride_offer';

export interface MyRide {
  id: string;
  role: RideRole;
  status: RideStatus;
  endReason: RideEndReason | null;
  /** Null se a outra pessoa eliminou a conta. */
  other: { id: string; name: string; phone: string | null } | null;
  origin: { lat: number; lng: number; name: string | null };
  destName: string | null;
  /** Hora deste telemóvel em que o pedido expira; null se já teve resposta. */
  expiresAt: number | null;
  isRated: boolean;
}

interface MyRideRow {
  id: string;
  role: RideRole;
  status: RideStatus;
  end_reason: RideEndReason | null;
  other_id: string | null;
  other_name: string | null;
  other_phone: string | null;
  origin_lat: number | string;
  origin_lng: number | string;
  origin_name: string | null;
  dest_name: string | null;
  seconds_left: number | null;
  is_rated: boolean;
}

/** Boleias abertas e as que acabaram há menos de 30 minutos. */
export async function listMyRides(): Promise<MyRide[]> {
  const { data, error } = await supabase.rpc('get_my_rides');
  if (error) throw new Error(error.message);
  return ((data ?? []) as MyRideRow[]).map((r) => ({
    id: r.id,
    role: r.role,
    status: r.status,
    endReason: r.end_reason,
    other: r.other_id
      ? { id: r.other_id, name: r.other_name ?? '', phone: r.other_phone }
      : null,
    origin: { lat: Number(r.origin_lat), lng: Number(r.origin_lng), name: r.origin_name },
    destName: r.dest_name,
    expiresAt: r.seconds_left === null ? null : Date.now() + r.seconds_left * 1000,
    isRated: r.is_rated,
  }));
}

export interface RequestRideInput {
  driverId: string;
  origin: { lat: number; lng: number; name: string | null };
  destName: string;
}

export async function requestRide({ driverId, origin, destName }: RequestRideInput): Promise<void> {
  const { error } = await supabase.rpc('request_ride', {
    p_driver_id: driverId,
    p_origin_lat: origin.lat,
    p_origin_lng: origin.lng,
    p_origin_name: origin.name,
    p_dest_name: destName,
  } as never);
  if (error) throw new Error(error.message);
}

export async function updateRide(rideId: string, action: RideAction): Promise<void> {
  const { error } = await supabase.rpc('update_ride', {
    p_ride_id: rideId,
    p_action: action,
  } as never);
  if (error) throw new Error(error.message);
}

/**
 * Avisa contactos mútuos; sem userIds, avisa todos. Devolve quantos têm um
 * telemóvel que pode receber o aviso.
 */
export async function notifyContacts(
  type: NetworkAlert,
  place: string | null,
  userIds: string[] | null = null,
): Promise<number> {
  const { data, error } = await supabase.rpc('notify_contacts', {
    p_type: type,
    p_place: place,
    p_user_ids: userIds,
  } as never);
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

/** Texto (namespace ride) para um erro das funções acima. */
export function rideErrorKey(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('driver_unavailable')) return 'trip_error_driver_unavailable';
  if (message.includes('ride_already_open')) return 'trip_error_already_open';
  if (message.includes('too_many_requests')) return 'trip_error_too_many';
  if (message.includes('ride_expired')) return 'trip_error_expired';
  if (message.includes('ride_state_changed') || message.includes('ride_not_found')) {
    return 'trip_error_changed';
  }
  return 'trip_error_failed';
}

export function isOpenRide(ride: MyRide): boolean {
  return ride.status === 'requested' || ride.status === 'accepted' || ride.status === 'in_progress';
}

/**
 * Texto (namespace ride) a mostrar quando uma boleia muda por acção da outra
 * pessoa ou do tempo; null se não há nada a dizer.
 */
export function rideChangeKey(before: RideStatus, now: MyRide): string | null {
  if (before === now.status) return null;
  if (now.role === 'passenger' && now.status === 'accepted') return 'trip_accepted_toast';
  if (now.status !== 'cancelled') return null;
  if (now.role === 'passenger') {
    if (now.endReason === 'declined') return 'trip_declined_toast';
    if (now.endReason === 'expired') return 'trip_expired_toast';
    return now.endReason === 'passenger_cancelled' ? null : 'trip_cancelled_toast';
  }
  // O motorista vê o pedido expirar no contador e sabe o que ele próprio recusou.
  return now.endReason === 'passenger_cancelled' || now.endReason === null
    ? 'trip_cancelled_toast'
    : null;
}
