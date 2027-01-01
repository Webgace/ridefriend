// Ficheiro: src/hooks/useDriverMode.ts | Função: estado e acções do Modo Motorista (P6)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MMKV } from 'react-native-mmkv';
import { supabase } from '@services/supabase';
import { notifyContacts } from '@services/rides.service';
import { useAuthStore } from '@store/authStore';
import { useLocation } from '@hooks/useLocation';
import { useNearbyPassengers } from '@hooks/useNearbyContacts';
import { GeoResult } from '@types/index';

export interface DriverRoute {
  origin: { lat: number; lng: number };
  dest: { lat: number; lng: number };
  destinationName: string;
}

interface State {
  isActive: boolean;
  currentRoute: DriverRoute | null;
  error: string | null;
}

const STORAGE = new MMKV({ id: 'ridefriend-driver' });
const KEY_LAST_ROUTE = 'driver.last_route';
const KEY_ACTIVE = 'driver.active';
const KEY_RECENT_DESTINATIONS = 'driver.recent_destinations';

export function useDriverMode() {
  const { user, setUser } = useAuthStore();
  const { myLocation, startDriverMode, stopTracking, isTracking } = useLocation();
  const [state, setState] = useState<State>({
    isActive: false,
    currentRoute: null,
    error: null,
  });

  // Hidrata última rota usada (MMKV) — útil ao reabrir a app.
  useEffect(() => {
    const stored = STORAGE.getString(KEY_LAST_ROUTE);
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as DriverRoute;
      setState((prev) => ({ ...prev, currentRoute: parsed }));
    } catch {
      STORAGE.delete(KEY_LAST_ROUTE);
    }
  }, []);

  const route = state.currentRoute;
  const { nearbyPassengers, isLoading: isLoadingPassengers, refresh: refreshPassengers } =
    useNearbyPassengers(
      route ? { origin: route.origin, dest: route.dest, radiusMeters: 500 } : null,
      state.isActive,
    );

  const persistRoute = useCallback((next: DriverRoute | null) => {
    if (next) {
      STORAGE.set(KEY_LAST_ROUTE, JSON.stringify(next));
    } else {
      STORAGE.delete(KEY_LAST_ROUTE);
    }
  }, []);

  const setRoute = useCallback(
    (destination: GeoResult) => {
      if (!myLocation) {
        setState((prev) => ({ ...prev, error: 'Sem localização disponível.' }));
        return;
      }
      const next: DriverRoute = {
        origin: { lat: myLocation.lat, lng: myLocation.lng },
        dest: { lat: destination.lat, lng: destination.lng },
        destinationName: destination.shortName || destination.displayName,
      };
      persistRoute(next);
      pushRecentDestination(destination);
      setState((prev) => ({ ...prev, currentRoute: next, error: null }));
    },
    [myLocation, persistRoute],
  );

  const clearRoute = useCallback(() => {
    persistRoute(null);
    setState((prev) => ({ ...prev, currentRoute: null }));
  }, [persistRoute]);

  const activateDriverMode = useCallback(async (): Promise<boolean> => {
    if (!user) {
      setState((prev) => ({ ...prev, error: 'Sessão inválida.' }));
      return false;
    }
    // Quem se registou só como passageiro não aparecia a ninguém como motorista.
    if (!user.isDriver) {
      const { error } = await supabase
        .from('users')
        .update({ is_driver: true } as never)
        .eq('id', user.id);
      if (error) {
        setState((prev) => ({ ...prev, error: 'Falha ao iniciar modo motorista.' }));
        return false;
      }
      setUser({ ...user, isDriver: true });
    }
    const ok = await startDriverMode();
    if (!ok) {
      setState((prev) => ({ ...prev, error: 'Falha ao iniciar modo motorista.' }));
      return false;
    }
    STORAGE.set(KEY_ACTIVE, true);
    setState((prev) => ({ ...prev, isActive: true, error: null }));
    return true;
  }, [user, setUser, startDriverMode]);

  const deactivateDriverMode = useCallback(async (): Promise<void> => {
    STORAGE.delete(KEY_ACTIVE);
    await stopTracking();
    setState((prev) => ({ ...prev, isActive: false }));
  }, [stopTracking]);

  // Se o sistema fechou a app com o motorista disponível, retoma ao reabrir (por
  // exemplo, pela notificação de um pedido). Passar a passageiro termina o modo.
  useEffect(() => {
    if (STORAGE.getBoolean(KEY_ACTIVE)) void activateDriverMode();
    return () => STORAGE.delete(KEY_ACTIVE);
  }, []);

  /** Devolve quantos contactos podem receber o aviso; lança se falhar. */
  const shareRouteWithNetwork = useCallback(async (): Promise<number> => {
    if (!state.currentRoute) return 0;
    return notifyContacts('route_shared', state.currentRoute.destinationName);
  }, [state.currentRoute]);

  const recentDestinations = useMemo<GeoResult[]>(() => readRecentDestinations(), [state.currentRoute]);

  return {
    ...state,
    isTrackingLocation: isTracking,
    nearbyPassengers,
    isLoadingPassengers,
    recentDestinations,
    setRoute,
    clearRoute,
    activateDriverMode,
    deactivateDriverMode,
    shareRouteWithNetwork,
    refreshPassengers,
  };
}

// Helpers de "destinos recentes" (MMKV, máx 3).

function readRecentDestinations(): GeoResult[] {
  const raw = STORAGE.getString(KEY_RECENT_DESTINATIONS);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as GeoResult[];
    return Array.isArray(list) ? list.slice(0, 3) : [];
  } catch {
    STORAGE.delete(KEY_RECENT_DESTINATIONS);
    return [];
  }
}

function pushRecentDestination(dest: GeoResult): void {
  const current = readRecentDestinations();
  const without = current.filter(
    (d) => d.lat !== dest.lat || d.lng !== dest.lng,
  );
  const next = [dest, ...without].slice(0, 3);
  STORAGE.set(KEY_RECENT_DESTINATIONS, JSON.stringify(next));
}

