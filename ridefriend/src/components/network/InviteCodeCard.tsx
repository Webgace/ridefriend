// Ficheiro: src/components/network/InviteCodeCard.tsx | Função: mostra o meu código de convite (copiar / trocar)
// Ref. mockup: .sheet "Convidar Amigo" no ridefriend.html
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import type { UseInviteCodeResult } from '@hooks/useInviteCode';

interface Props {
  invite: UseInviteCodeResult;
}

export default function InviteCodeCard({ invite }: Props) {
  const { t } = useT('ride');
  const { t: tCommon } = useT('common');
  const { code, isError, isRenewing, retry, renew } = invite;
  // O feedback fica no cartão: um toast aparecia por trás do bottom sheet.
  const [note, setNote] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const handleCopy = async () => {
    if (!code) return;
    try {
      await Clipboard.setStringAsync(code);
      setNote(t('invite_code_copied'));
    } catch {
      setNote(t('invite_code_copy_failed'));
    }
  };

  const handleRenew = async () => {
    try {
      await renew();
      setNote(t('invite_code_renewed'));
    } catch {
      setNote(t('invite_code_failed'));
    } finally {
      setConfirming(false);
    }
  };

  if (!code) {
    return (
      <View style={styles.card}>
        {isError ? (
          <>
            <Text style={styles.note}>{t('invite_code_failed')}</Text>
            <TouchableOpacity activeOpacity={0.8} onPress={retry} style={styles.link}>
              <Text style={styles.linkText}>{t('contact_requests_retry')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator color={COLORS.navy} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{t('invite_code_mine')}</Text>
      <View style={styles.codeRow}>
        <Text style={styles.code} selectable>
          {code}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleCopy}
          accessibilityRole="button"
          accessibilityLabel={t('invite_code_copy_a11y')}
          style={styles.copyBtn}
        >
          <Ionicons name="copy-outline" size={18} color={COLORS.navy} />
        </TouchableOpacity>
      </View>
      <Text style={styles.note}>
        {confirming ? t('invite_code_renew_warning') : note ?? t('invite_code_hint')}
      </Text>
      <View style={styles.links}>
        {confirming ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setConfirming(false)}
            disabled={isRenewing}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={styles.linkText}>{tCommon('cancel')}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => (confirming ? void handleRenew() : setConfirming(true))}
          disabled={isRenewing}
          accessibilityRole="button"
          style={styles.link}
        >
          <Text style={[styles.linkText, confirming && styles.linkDanger]}>
            {t('invite_code_renew')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    alignSelf: 'stretch',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    gap: 6,
    padding: 16,
  },
  code: { color: COLORS.navy, fontFamily: FONTS.soraExtra, fontSize: 26, letterSpacing: 1 },
  codeRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  copyBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  label: { color: COLORS.text2, fontFamily: FONTS.bodyMedium, fontSize: 13 },
  link: { justifyContent: 'center', minHeight: 40, paddingHorizontal: 12 },
  linkDanger: { color: COLORS.red },
  linkText: { color: COLORS.navy, fontFamily: FONTS.soraBold, fontSize: 13 },
  links: { flexDirection: 'row' },
  note: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
