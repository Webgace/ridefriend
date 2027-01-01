// Ficheiro: src/components/ride/RideCard.tsx | Função: cartão da boleia em curso, para motorista e passageiro
// Ref. mockup: .p-card no ridefriend.html
import React from 'react';
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import type { MyRide, RideAction } from '@services/rides.service';

interface Props {
  ride: MyRide;
  disabled: boolean;
  onAction: (action: RideAction) => void;
}

function openMap({ lat, lng }: { lat: number; lng: number }) {
  const point = `${lat},${lng}`;
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?q=${point}` : `geo:${point}?q=${point}`;
  Linking.openURL(url).catch(() => null);
}

export default function RideCard({ ride, disabled, onAction }: Props) {
  const { t } = useT('ride');
  const isDriver = ride.role === 'driver';
  const name = ride.other?.name ?? '';
  const phone = ride.other?.phone;

  const title =
    ride.status === 'requested'
      ? t('trip_waiting_title', { name })
      : ride.status === 'in_progress'
        ? t('trip_in_progress_title', { name })
        : isDriver
          ? t('trip_driver_accepted_title', { name })
          : t('trip_passenger_accepted_title', { name });

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {ride.origin.name ? (
        <Text style={styles.meta}>{t('trip_from', { place: ride.origin.name })}</Text>
      ) : null}
      {ride.destName ? (
        <Text style={styles.meta}>{t('trip_to', { place: ride.destName })}</Text>
      ) : null}

      <View style={styles.actions}>
        {phone && ride.status !== 'requested' ? (
          <Button label={t('call')} onPress={() => void Linking.openURL(`tel:${phone}`).catch(() => null)} />
        ) : null}
        {isDriver && ride.status === 'accepted' ? (
          <Button label={t('trip_open_map')} onPress={() => openMap(ride.origin)} />
        ) : null}
        {ride.status !== 'in_progress' ? (
          <Button label={t('trip_cancel')} onPress={() => onAction('cancel')} disabled={disabled} />
        ) : null}
        {isDriver && ride.status === 'accepted' ? (
          <Button label={t('trip_start')} onPress={() => onAction('start')} disabled={disabled} primary />
        ) : null}
        {ride.status === 'in_progress' ? (
          <Button label={t('trip_complete')} onPress={() => onAction('complete')} disabled={disabled} primary />
        ) : null}
      </View>
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}

function Button({ label, onPress, disabled, primary }: ButtonProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.8}
      disabled={disabled}
      onPress={onPress}
      style={[styles.btn, primary && styles.btnPrimary, disabled && styles.btnDisabled]}
    >
      <Text style={[styles.btnText, primary && styles.btnTextPrimary]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 14,
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  btnDisabled: { opacity: 0.6 },
  btnPrimary: { backgroundColor: COLORS.green },
  btnText: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 13 },
  btnTextPrimary: { color: COLORS.white },
  card: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.green,
    borderRadius: 20,
    borderWidth: 1,
    gap: 2,
    padding: 14,
  },
  meta: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13 },
  title: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 16 },
});
