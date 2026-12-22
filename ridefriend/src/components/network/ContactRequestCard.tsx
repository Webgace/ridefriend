// Ficheiro: src/components/network/ContactRequestCard.tsx | Função: cartão de um pedido de contacto (aceitar / recusar)
// Ref. mockup: .p-card + .avatar + .btn-sm no ridefriend.html
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS, RELATION_COLORS } from '@constants/theme';
import { useT } from '@hooks/useT';
import type { ContactRequest } from '@services/contactRequests.service';

interface Props {
  request: ContactRequest;
  disabled: boolean;
  onAccept: () => void;
  /** Ausente nos pedidos já recusados. */
  onDecline?: () => void;
}

export default function ContactRequestCard({ request, disabled, onAccept, onDecline }: Props) {
  const { t } = useT('ride');
  const { name, photoUrl } = request;

  return (
    <View style={styles.card}>
      <View style={styles.identity}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.avatar} accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.initial}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
        )}
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.meta}>
            {t(onDecline ? 'contact_request_wants' : 'contact_request_declined_meta')}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        {onDecline ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onDecline}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={t('contact_request_decline_a11y', { name })}
            style={[styles.btn, styles.btnDecline]}
          >
            <Text style={styles.btnDeclineText}>{t('contact_request_decline')}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onAccept}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('contact_request_accept_a11y', { name })}
          style={[styles.btn, styles.btnAccept]}
        >
          <Text style={styles.btnAcceptText}>{t('contact_request_accept')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
  avatar: {
    alignItems: 'center',
    backgroundColor: RELATION_COLORS.friend.avatarBg,
    borderRadius: 23,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  body: { flex: 1, gap: 2 },
  btn: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  btnAccept: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  btnAcceptText: { color: COLORS.white, fontFamily: FONTS.bodySemi, fontSize: 14 },
  btnDecline: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
  btnDeclineText: { color: COLORS.text2, fontFamily: FONTS.bodySemi, fontSize: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  identity: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  initial: {
    color: RELATION_COLORS.friend.avatarFg,
    fontFamily: FONTS.soraBold,
    fontSize: 18,
  },
  meta: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 12 },
  name: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 14 },
});
