// Ficheiro: src/hooks/useMyRides.ts | Função: boleias do utilizador, partilhadas entre ecrãs
import { useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@services/supabase';
import {
  isOpenRide,
  listMyRides,
  requestRide,
  updateRide,
  type MyRide,
  type RideAction,
} from '@services/rides.service';
import { useAuthStore } from '@store/authStore';

// O Realtime actualiza na hora; isto cobre falhas de rede e pedidos expirados.
const POLL_OPEN_MS = 5_000;
const POLL_IDLE_MS = 30_000;
const NO_RIDES: MyRide[] = [];

export function useMyRides() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();
  // A chave inclui o utilizador para nunca mostrar boleias de outra conta.
  const queryKey = useMemo(() => ['my-rides', userId], [userId]);

  const { data } = useQuery({
    queryKey,
    queryFn: listMyRides,
    enabled: userId !== null,
    refetchInterval: (query) =>
      query.state.data?.some(isOpenRide) ? POLL_OPEN_MS : POLL_IDLE_MS,
  });

  // Também actualiza quando falha: a boleia pode ter mudado entretanto.
  const onSettled = () => queryClient.invalidateQueries({ queryKey });
  const requestMutation = useMutation({ mutationFn: requestRide, onSettled });
  const updateMutation = useMutation({
    mutationFn: (v: { rideId: string; action: RideAction }) => updateRide(v.rideId, v.action),
    onSettled,
  });

  return {
    rides: data ?? NO_RIDES,
    request: requestMutation.mutateAsync,
    update: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}

/** Actualiza na hora quando a outra pessoa muda a boleia. Usar num só sítio da app. */
export function useMyRidesRealtime(): void {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['my-rides', userId] });
    };
    const rides = { event: '*', schema: 'public', table: 'rides' } as const;
    const channel = supabase
      .channel(`my-rides:${userId}`)
      .on('postgres_changes', { ...rides, filter: `driver_id=eq.${userId}` }, refresh)
      .on('postgres_changes', { ...rides, filter: `passenger_id=eq.${userId}` }, refresh)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
