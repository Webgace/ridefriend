// Ficheiro: src/components/sos/SosAction.tsx | Função: botão largo dos painéis de SOS
import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS, FONTS } from '@constants/theme';

interface Props {
  label: string;
  onPress: () => void;
  primary?: boolean;
}

export default function SosAction({ label, onPress, primary }: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.btn, primary && styles.btnPrimary]}
    >
      <Text style={[styles.text, primary && styles.textPrimary]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  btnPrimary: { backgroundColor: COLORS.red },
  text: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 14 },
  textPrimary: { color: COLORS.white },
});
