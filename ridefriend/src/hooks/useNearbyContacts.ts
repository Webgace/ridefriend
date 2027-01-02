// Ficheiro: src/hooks/useNearbyContacts.ts | Função: motoristas/passageiros próximos da rede de contactos (P4 v2.1)
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@services/supabase';
import { subscribeToContactsLocations, unsubscribe } from '@services/realtime.service';
import { useAuthStore } from '@store/authStore';
import { useMarketStore } from '@store/marketStore';
import { haversineDistance, estimateETA } from '@utils/geo';
import { NearbyDriver, NearbyPassenger } from '@types/index';

// O motorista não recebe avisos de posição dos passageiros: volta a perguntar.
const PASSENGERS_REFRESH_MS = 20_000;

interface UseNearbyContactsState {
  nearbyDrivers: NearbyDriver[];
  nearbyPassengers: NearbyPassenger[];
  isLoading: boolean;
  error: string | null;
}

interface PassengerRouteOptions {
  origin: { lat: number; lng: number };
  dest: { lat: number; lng: number };
  radiusMeters?: number;
}

/**
 * Lista contactos do utilizador (vai à tabela contacts uma vez).
 */
async function fetchContactIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('contacts')
    .select('contact_user_id')
    .eq('user_id', userId);

  if (error) {
    console.error('fetchContactIds error:', error);
    return [];
  }
  return (data ?? []).map((row) => row.contact_user_id);
}

/**
 * Hook do passageiro: motoristas activos da rede num raio.
 * Usa RPC nearby_drivers (que já filtra por contactos) + realtime para refresh.
 */
export function useNearbyContacts(
  myLocation: { lat: number; lng: number } | null,
  radiusKm = 5,
  enabled = true,
) {
  const { user } = useAuthStore();
  const { config } = useMarketStore();
  const [state, setState] = useState<UseNearbyContactsState>({
    nearbyDrivers: [],
    nearbyPassengers: [],
    isLoading: false,
    error: null,
  });
  const channelRef = useRef<string | null>(null);

  const loadedOnce = useRef(false);

  // `quiet`: actualização automática, não mostra carregamento (o ecrã piscava).
  const fetchDrivers = useCallback(async (quiet = false) => {
    if (!user || !myLocation) return;
    if (!quiet || !loadedOnce.current) setState((prev) => ({ ...prev, isLoading: true }));

    const { data, error } = await supabase.rpc('nearby_drivers', {
      p_user_id: user.id,
      p_radius_km: radiusKm,
    });

    if (error) {
      setState((prev) => ({ ...prev, error: error.message, isLoading: false }));
      return;
    }

    loadedOnce.current = true;
    const drivers: NearbyDriver[] = (data ?? []).map((row) => ({
      id: row.driver_id,
      phone: row.phone,
      name: row.name,
      avatar: row.photo_url ?? undefined,
      rating: Number(row.rating_avg ?? 0),
      totalRides: 0,
      isDriver: true,
      isPassenger: false,
      marketCode: config?.code ?? 'ao',
      createdAt: '',
      updatedAt: '',
      distance: Number(row.distance_km ?? 0),
      eta: Number(row.eta_minutes ?? 0),
      group: row.group_type,
      location: { latitude: Number(row.lat), longitude: Number(row.lng) },
    }));

    // Ordena por ETA crescente (motorista mais próximo primeiro).
    drivers.sort((a, b) => a.eta - b.eta);

    setState((prev) => ({ ...prev, nearbyDrivers: drivers, isLoading: false, error: null }));
  }, [user, myLocation, radiusKm, config?.code]);

  // Subscrição realtime: quando uma localização da rede muda, faz refetch.
  useEffect(() => {
    if (!enabled || !user) return;
    let cancelled = false;

    (async () => {
      const contactIds = await fetchContactIds(user.id);
      if (cancelled) return;
      const channelName = `locations:${user.id}`;
      channelRef.current = channelName;
      subscribeToContactsLocations(user.id, contactIds, () => {
        // Refetch o RPC em vez de mutar o estado pontualmente — mais simples e correcto.
        fetchDrivers(true).catch((err) => console.warn('realtime refetch failed:', err));
      });
    })();

    return () => {
      cancelled = true;
      if (channelRef.current) {
        unsubscribe(channelRef.current).catch(() => null);
        channelRef.current = null;
      }
    };
  }, [enabled, user, fetchDrivers]);

  useEffect(() => {
    if (enabled && user && myLocation) {
      fetchDrivers(true).catch((err) => console.warn('fetchDrivers failed:', err));
    }
  }, [enabled, user, myLocation, fetchDrivers]);

  const refresh = useCallback(() => {
    fetchDrivers().catch((err) => console.warn('refresh failed:', err));
  }, [fetchDrivers]);

  return { ...state, refresh };
}

/**
 * Hook do passageiro: outros passageiros da rede na mesma paragem (P5 secção "Outros na Paragem").
 * Chama o RPC nearby_passengers_at_stop com um raio em metros.
 */
export function useNearbyPassengersAtStop(
  myLocation: { lat: number; lng: number } | null,
  radiusMeters = 100,
  enabled = true,
) {
  const { user } = useAuthStore();
  const { config } = useMarketStore();
  const [state, setState] = useState<{
    nearbyPassengers: NearbyPassenger[];
    isLoading: boolean;
    error: string | null;
  }>({
    nearbyPassengers: [],
    isLoading: false,
    error: null,
  });

  const fetch = useCallback(async () => {
    if (!user || !myLocation) return;
    setState((prev) => ({ ...prev, isLoading: true }));

    const { data, error } = await supabase.rpc('nearby_passengers_at_stop', {
      p_user_id: user.id,
      p_radius_m: radiusMeters,
    });

    if (error) {
      setState((prev) => ({ ...prev, error: error.message, isLoading: false }));
      return;
    }

    const passengers: NearbyPassenger[] = (data ?? []).map((row) => ({
      id: row.passenger_id,
      phone: row.phone,
      name: row.name,
      avatar: row.photo_url ?? undefined,
      rating: 0,
      totalRides: 0,
      isDriver: false,
      isPassenger: true,
      marketCode: config?.code ?? 'ao',
      createdAt: '',
      updatedAt: '',
      distance: Number(row.distance_m ?? 0) / 1000,
      group: row.group_type,
      location: { latitude: Number(row.lat), longitude: Number(row.lng) },
    }));

    setState({ nearbyPassengers: passengers, isLoading: false, error: null });
  }, [user, myLocation, radiusMeters, config?.code]);

  useEffect(() => {
    if (enabled && user && myLocation) {
      fetch().catch((err) => console.warn('fetch passengers at stop failed:', err));
    }
  }, [enabled, user, myLocation, fetch]);

  return { ...state, refresh: fetch };
}

/**
 * Hook do motorista: passageiros da rede de contactos perto da rota actual.
 * Chama o RPC nearby_passengers — accept a route { origin, dest, radiusMeters }.
 */
export function useNearbyPassengers(route: PassengerRouteOptions | null, enabled = true) {
  const { user } = useAuthStore();
  const { config } = useMarketStore();
  const [state, setState] = useState<{
    nearbyPassengers: NearbyPassenger[];
    isLoading: boolean;
    error: string | null;
  }>({
    nearbyPassengers: [],
    isLoading: false,
    error: null,
  });

  const radius = route?.radiusMeters ?? 500;
  const originLat = route?.origin.lat;
  const originLng = route?.origin.lng;
  const destLat = route?.dest.lat;
  const destLng = route?.dest.lng;
  const latestRequest = useRef(0);

  // Depende dos números e não do objecto `route`: quem chama cria um novo em cada
  // render, e isso punha o ecrã a pedir a lista sem parar.
  const fetch = useCallback(async (quiet = false) => {
    if (!user) return;
    if (
      originLat === undefined ||
      originLng === undefined ||
      destLat === undefined ||
      destLng === undefined
    ) {
      return;
    }
    const request = ++latestRequest.current;
    if (!quiet) setState((prev) => ({ ...prev, isLoading: true }));

    const { data, error } = await supabase.rpc('nearby_passengers', {
      p_driver_id: user.id,
      p_origin_lat: originLat,
      p_origin_lng: originLng,
      p_dest_lat: destLat,
      p_dest_lng: destLng,
      p_radius_m: radius,
    });

    // A rota mudou entretanto: esta resposta já não interessa.
    if (request !== latestRequest.current) return;

    if (error) {
      setState((prev) => ({ ...prev, error: error.message, isLoading: false }));
      return;
    }

    const passengers: NearbyPassenger[] = (data ?? []).map((row) => ({
      id: row.passenger_id,
      phone: row.phone,
      name: row.name,
      avatar: row.photo_url ?? undefined,
      rating: 0,
      totalRides: 0,
      isDriver: false,
      isPassenger: true,
      marketCode: config?.code ?? 'ao',
      createdAt: '',
      updatedAt: '',
      distance: haversineDistance(
        Number(row.lat),
        Number(row.lng),
        originLat,
        originLng,
      ),
      group: row.group_type,
      location: { latitude: Number(row.lat), longitude: Number(row.lng) },
    }));

    setState({ nearbyPassengers: passengers, isLoading: false, error: null });
  }, [user, originLat, originLng, destLat, destLng, radius, config?.code]);

  useEffect(() => {
    if (!enabled) return;
    const load = (quiet: boolean) =>
      fetch(quiet).catch((err) => console.warn('fetch passengers failed:', err));
    void load(false);
    const id = setInterval(() => void load(true), PASSENGERS_REFRESH_MS);
    return () => clearInterval(id);
  }, [enabled, fetch]);

  const refresh = useCallback(() => fetch(), [fetch]);

  // estimateETA disponível para callers que queiram ordenar por ETA — não é usado
  // internamente, mas exporta-se para evitar warning de import morto.
  void estimateETA;

  return { ...state, refresh };
}
