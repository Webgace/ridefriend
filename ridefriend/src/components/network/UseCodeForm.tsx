// Ficheiro: src/components/network/UseCodeForm.tsx | Função: escrever o código de um amigo e enviar o pedido
// Ref. mockup: .sheet no ridefriend.html
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { redeemInviteCode } from '@services/inviteCodes.service';
import { useUiHostStore } from '@store/uiHostStore';
import { formatInviteCode, INVITE_CODE_LENGTH, normalizeInviteCode } from '@utils/invite';
import type { ContactGroup } from '../../types';

interface Props {
  group: ContactGroup;
  /** Pedido enviado ou ligação feita: o sheet fecha e a rede é actualizada. */
  onDone: () => void;
}

export default function UseCodeForm({ group, onDone }: Props) {
  const { t } = useT('ride');
  const showToast = useUiHostStore((s) => s.showToast);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const complete = normalizeInviteCode(text).length === INVITE_CODE_LENGTH;

  const handleSubmit = async () => {
    if (submitting || !complete) return;
    setSubmitting(true);
    setError(null);
    try {
      const { status, name } = await redeemInviteCode(normalizeInviteCode(text), group);
      if (status === 'requested' || status === 'connected') {
        showToast({
          message: t(status === 'requested' ? 'use_code_requested' : 'contact_request_accepted', {
            name,
          }),
          tone: 'success',
        });
        setText('');
        onDone();
        return;
      }
      setError(t(`use_code_${status}`));
    } catch {
      setError(t('use_code_failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.body}>{t('use_code_body')}</Text>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(formatInviteCode(v));
          setError(null);
        }}
        placeholder="ABCD-EFGH"
        placeholderTextColor={COLORS.text3}
        accessibilityLabel={t('use_code_label')}
        autoCapitalize="characters"
        autoCorrect={false}
        onSubmitEditing={() => void handleSubmit()}
        style={styles.input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => void handleSubmit()}
        disabled={!complete || submitting}
        accessibilityRole="button"
        style={[styles.btn, (!complete || submitting) && styles.disabled]}
      >
        <Text style={styles.btnText}>{t('use_code_submit')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13, lineHeight: 18 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    paddingVertical: 14,
  },
  btnText: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 14 },
  disabled: { opacity: 0.5 },
  error: { color: COLORS.red, fontFamily: FONTS.bodyRegular, fontSize: 13 },
  input: {
    backgroundColor: COLORS.gray50,
    borderColor: COLORS.border,
    borderRadius: 14,
    borderWidth: 1,
    color: COLORS.text,
    fontFamily: FONTS.soraBold,
    fontSize: 20,
    letterSpacing: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlign: 'center',
  },
  root: { gap: 10, paddingTop: 4 },
});
