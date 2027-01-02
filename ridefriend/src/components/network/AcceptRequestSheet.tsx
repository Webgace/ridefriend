// Ficheiro: src/components/network/AcceptRequestSheet.tsx | Função: bottom sheet para escolher a relação e confirmar um pedido
// Ref. mockup: .sheet + .sheet-overlay + .sheet-title no ridefriend.html
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS, RELATION_COLORS } from '@constants/theme';
import { useT } from '@hooks/useT';
import type { ContactRequest } from '@services/contactRequests.service';
import type { ContactGroup } from '../../types';
import SheetOverlay from '@components/ui/SheetOverlay';

const GROUPS: ContactGroup[] = ['family', 'friend', 'colleague', 'neighbour'];

interface Props {
  request: ContactRequest | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (group: ContactGroup) => void;
}

export default function AcceptRequestSheet({ request, submitting, onClose, onConfirm }: Props) {
  const { t } = useT('ride');
  const { t: tCommon } = useT('common');
  const [group, setGroup] = useState<ContactGroup>('friend');

  useEffect(() => {
    if (request) setGroup('friend');
  }, [request]);

  if (!request) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <SheetOverlay style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={styles.title}>{t('contact_request_sheet_title', { name: request.name })}</Text>
          <Text style={styles.body}>{t('contact_request_sheet_body')}</Text>

          <Text style={styles.label}>{t('contact_request_relation')}</Text>
          <View style={styles.chips}>
            {GROUPS.map((g) => {
              const active = g === group;
              const palette = RELATION_COLORS[g];
              return (
                <TouchableOpacity
                  key={g}
                  activeOpacity={0.8}
                  onPress={() => setGroup(g)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.chip, { backgroundColor: active ? palette.fg : palette.bg }]}
                >
                  <Text style={[styles.chipText, { color: active ? COLORS.white : palette.fg }]}>
                    {t(`rel_${g}`)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              disabled={submitting}
              accessibilityRole="button"
              style={[styles.btn, styles.btnCancel]}
            >
              <Text style={styles.btnCancelText}>{tCommon('cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => onConfirm(group)}
              disabled={submitting}
              accessibilityRole="button"
              style={[styles.btn, styles.btnConfirm, submitting && styles.btnBusy]}
            >
              <Text style={styles.btnConfirmText}>{t('contact_request_accept')}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </SheetOverlay>
    </Modal>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  body: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20 },
  btn: { alignItems: 'center', borderRadius: 20, flex: 1, paddingVertical: 14 },
  btnBusy: { opacity: 0.6 },
  btnCancel: { backgroundColor: COLORS.surface },
  btnCancelText: { color: COLORS.text, fontFamily: FONTS.bodySemi, fontSize: 14 },
  btnConfirm: { backgroundColor: COLORS.navy },
  btnConfirmText: { color: COLORS.white, fontFamily: FONTS.bodySemi, fontSize: 14 },
  chip: {
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 16,
  },
  chipText: { fontFamily: FONTS.bodySemi, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  handle: {
    alignSelf: 'center',
    backgroundColor: COLORS.border,
    borderRadius: 2,
    height: 4,
    marginBottom: 4,
    width: 36,
  },
  label: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 13, marginTop: 4 },
  overlay: { backgroundColor: 'rgba(13,31,56,0.55)' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    gap: 12,
    padding: 20,
    paddingBottom: 32,
  },
  title: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 18 },
});
