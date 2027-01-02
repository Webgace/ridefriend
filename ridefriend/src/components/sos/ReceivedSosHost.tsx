// Ficheiro: src/components/sos/ReceivedSosHost.tsx | Função: mostra um SOS recebido por cima de qualquer ecrã
// Lê a caixa de notificações, por isso aparece mesmo que o push não tenha chegado.
import React, { useEffect } from 'react';
import { Linking, Modal, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { subscribeToNotificationType } from '@services/notifications.service';
import { listReceivedSos, mapsUrl, markSosSeen, telUrl } from '@services/sos.service';
import { useAuthStore } from '@store/authStore';
import SosAction from '@components/sos/SosAction';
import SheetOverlay from '@components/ui/SheetOverlay';

const POLL_MS = 30_000;

export default function ReceivedSosHost() {
  const { t } = useT('ride');
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['received-sos', userId],
    queryFn: () => listReceivedSos(userId),
    enabled: userId !== '',
    refetchInterval: POLL_MS,
  });
  const seen = useMutation({
    mutationFn: markSosSeen,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['received-sos', userId] }),
  });

  useEffect(
    () =>
      subscribeToNotificationType('sos_alert', () => {
        void queryClient.invalidateQueries({ queryKey: ['received-sos', userId] });
      }),
    [queryClient, userId],
  );

  const sos = data?.[0];
  if (!sos) return null;
  const { coords, fromName, fromPhone } = sos;
  const time = new Date(sos.createdAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => seen.mutate(sos.id)}>
      <SheetOverlay style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{t('sos_received_title', { name: fromName })}</Text>
          <Text style={styles.body}>
            {t(coords ? 'sos_received_body' : 'sos_received_no_location', { time })}
          </Text>
          {coords ? (
            <SosAction
              primary
              label={t('trip_open_map')}
              onPress={() => void Linking.openURL(mapsUrl(coords)).catch(() => null)}
            />
          ) : null}
          {fromPhone ? (
            <SosAction
              primary={!coords}
              label={t('sos_call', { name: fromName })}
              onPress={() => void Linking.openURL(telUrl(fromPhone)).catch(() => null)}
            />
          ) : null}
          <SosAction label={t('sos_received_seen')} onPress={() => seen.mutate(sos.id)} />
        </View>
      </SheetOverlay>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { color: COLORS.text, fontFamily: FONTS.bodyRegular, fontSize: 15 },
  overlay: { backgroundColor: COLORS.navy },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    gap: 12,
    padding: 20,
    paddingBottom: 32,
  },
  title: { color: COLORS.red, fontFamily: FONTS.soraBold, fontSize: 20 },
});
