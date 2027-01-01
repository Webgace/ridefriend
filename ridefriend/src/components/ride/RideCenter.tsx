// Ficheiro: src/components/ride/RideCenter.tsx | Função: boleias abertas, pedidos recebidos e avaliação no Início
// Vive no HomeTabScreen, fora dos modos: um pedido tem de aparecer mesmo que a app
// tenha sido reaberta pela notificação e ainda não esteja em Modo Motorista.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '@constants/theme';
import { useMyRides, useMyRidesRealtime } from '@hooks/useMyRides';
import { useT } from '@hooks/useT';
import {
  isOpenRide,
  rideChangeKey,
  rideErrorKey,
  type MyRide,
  type RideAction,
} from '@services/rides.service';
import { useUiHostStore } from '@store/uiHostStore';
import type { RideStatus } from '../../types';
import PendingRequestSheet from '@components/driver/PendingRequestSheet';
import RatingBottomSheet from '@components/profile/RatingBottomSheet';
import RideCard from '@components/ride/RideCard';

export default function RideCenter() {
  const { t } = useT('ride');
  const { t: tCommon } = useT('common');
  const showToast = useUiHostStore((s) => s.showToast);
  const showConfirm = useUiHostStore((s) => s.showConfirm);
  const { rides, update, isUpdating } = useMyRides();
  useMyRidesRealtime();

  // Diz ao utilizador o que a outra pessoa fez desde a última actualização.
  const lastStatus = useRef(new Map<string, RideStatus>());
  useEffect(() => {
    for (const ride of rides) {
      const before = lastStatus.current.get(ride.id);
      lastStatus.current.set(ride.id, ride.status);
      const key = before ? rideChangeKey(before, ride) : null;
      if (key) {
        showToast({
          message: t(key, { name: ride.other?.name ?? '' }),
          tone: ride.status === 'accepted' ? 'success' : 'info',
          durationMs: 5000,
        });
      }
    }
  }, [rides, showToast, t]);

  const run = useCallback(
    async (ride: MyRide, action: RideAction) => {
      try {
        await update({ rideId: ride.id, action });
      } catch (error) {
        showToast({ message: t(rideErrorKey(error)), tone: 'error' });
      }
    },
    [update, showToast, t],
  );

  const handleAction = (ride: MyRide, action: RideAction) => {
    const needsConfirm = action === 'complete' || (action === 'cancel' && ride.status === 'accepted');
    if (!needsConfirm) {
      void run(ride, action);
      return;
    }
    showConfirm({
      title: t(action === 'complete' ? 'trip_complete_confirm' : 'trip_cancel_confirm'),
      confirmLabel: t(action === 'complete' ? 'trip_complete' : 'trip_cancel'),
      cancelLabel: tCommon('back'),
      destructive: action === 'cancel',
      onConfirm: () => run(ride, action),
    });
  };

  const incoming = rides.find((r) => r.role === 'driver' && r.status === 'requested');
  const cards = rides.filter((r) => isOpenRide(r) && !(r.role === 'driver' && r.status === 'requested'));

  const [ratingClosed, setRatingClosed] = useState<ReadonlySet<string>>(new Set());
  const toRate = rides.find(
    (r) => r.status === 'completed' && r.other && !r.isRated && !ratingClosed.has(r.id),
  );

  return (
    <>
      {cards.length > 0 ? (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {cards.map((ride) => (
            <RideCard
              key={ride.id}
              ride={ride}
              disabled={isUpdating}
              onAction={(action) => handleAction(ride, action)}
            />
          ))}
        </ScrollView>
      ) : null}

      {incoming ? (
        <PendingRequestSheet
          key={incoming.id}
          name={incoming.other?.name ?? ''}
          pickup={incoming.origin.name}
          destination={incoming.destName}
          expiresAt={incoming.expiresAt ?? 0}
          disabled={isUpdating}
          onAccept={() => run(incoming, 'accept')}
          onDecline={() => run(incoming, 'decline')}
        />
      ) : null}

      <RatingBottomSheet
        visible={Boolean(toRate)}
        rideId={toRate?.id ?? null}
        rated={toRate?.other ?? null}
        onClose={() => {
          if (toRate) setRatingClosed((prev) => new Set(prev).add(toRate.id));
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Um motorista pode levar várias pessoas: a lista desliza em vez de tapar o ecrã.
  list: { backgroundColor: COLORS.surface, flexGrow: 0, maxHeight: 320 },
  listContent: { gap: 10, paddingHorizontal: 16, paddingTop: 12 },
});
