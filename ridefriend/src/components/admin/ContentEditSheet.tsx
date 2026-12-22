// Ficheiro: src/components/admin/ContentEditSheet.tsx | Função: editar um texto da app ou uma página legal
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { placeholderProblem, placeholdersIn } from '@i18n/catalog';

export interface EditTarget {
  key: string;
  title: string;
  /** Texto que vem com a app; null nas páginas legais. */
  original: string | null;
  /** Texto actual; null enquanto carrega. */
  value: string | null;
  isEdited: boolean;
}

interface Props {
  target: EditTarget | null;
  localeLabel: string;
  saving: boolean;
  onClose: () => void;
  /** null repõe o texto original. */
  onSave: (value: string | null) => void;
}

export default function ContentEditSheet({ target, localeLabel, saving, onClose, onSave }: Props) {
  const [draft, setDraft] = useState('');
  const loadedValue = target?.value ?? null;
  const targetKey = target?.key;

  useEffect(() => {
    setDraft(loadedValue ?? '');
  }, [targetKey, loadedValue]);

  if (!target) return null;

  const isPage = target.original === null;
  const loading = target.value === null;
  const text = draft.trim();
  const problem =
    text === ''
      ? 'O texto não pode ficar vazio.'
      : target.original !== null
      ? placeholderProblem(target.original, text)
      : null;
  const marks = target.original !== null ? placeholdersIn(target.original) : [];
  const canSave = !loading && !saving && !problem && text !== target.value;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={[styles.sheet, isPage && styles.sheetTall]}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.title}>{target.title}</Text>
              <Text style={styles.meta}>{localeLabel}</Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={20} color={COLORS.text2} />
            </Pressable>
          </View>

          <ScrollView
            style={isPage && styles.flex}
            contentContainerStyle={[styles.body, isPage && styles.bodyTall]}
            keyboardShouldPersistTaps="handled"
          >
            {target.original !== null ? (
              <View style={styles.original}>
                <Text style={styles.label}>Texto original</Text>
                <Text style={styles.originalText}>{target.original}</Text>
              </View>
            ) : (
              <Text style={styles.hint}>
                Usa ## para títulos, - para listas e **negrito**. {'{{support_email}}'} e{' '}
                {'{{privacy_email}}'} são trocados pelos emails definidos no painel.
              </Text>
            )}
            {loading ? (
              <ActivityIndicator color={COLORS.navy} style={styles.loading} />
            ) : (
              <TextInput
                value={draft}
                onChangeText={setDraft}
                multiline
                accessibilityLabel="Novo texto"
                textAlignVertical="top"
                style={[styles.input, isPage && styles.inputTall]}
              />
            )}
            {marks.length > 0 ? (
              <Text style={styles.hint}>
                Mantém {marks.map((name) => `{{${name}}}`).join(', ')}: a app troca por valores
                reais.
              </Text>
            ) : null}
            {!loading && problem && text !== (target.value ?? '') ? (
              <Text style={styles.problem}>{problem}</Text>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            {target.isEdited && target.original !== null ? (
              <Pressable
                onPress={() => onSave(null)}
                disabled={saving}
                accessibilityRole="button"
                style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}
              >
                <Text style={styles.resetText}>Repor original</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => onSave(text)}
              disabled={!canSave}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.saveBtn,
                pressed && styles.pressed,
                !canSave && styles.disabled,
              ]}
            >
              <Text style={styles.saveText}>{saving ? 'A guardar...' : 'Guardar'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, padding: 16 },
  bodyTall: { flexGrow: 1 },
  closeBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  disabled: { opacity: 0.4 },
  flex: { flex: 1 },
  footer: {
    borderTopColor: COLORS.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    paddingBottom: 28,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  hint: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 12, lineHeight: 17 },
  input: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.navy,
    borderRadius: 12,
    borderWidth: 1,
    color: COLORS.text,
    fontFamily: FONTS.bodyRegular,
    fontSize: 15,
    lineHeight: 21,
    minHeight: 90,
    padding: 12,
  },
  inputTall: { flex: 1, minHeight: 320 },
  label: { color: COLORS.text2, fontFamily: FONTS.bodySemi, fontSize: 11 },
  loading: { marginVertical: 32 },
  meta: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 12, marginTop: 2 },
  original: { backgroundColor: COLORS.gray50, borderRadius: 12, gap: 4, padding: 12 },
  originalText: { color: COLORS.text, fontFamily: FONTS.bodyRegular, fontSize: 14, lineHeight: 20 },
  overlay: { backgroundColor: 'rgba(13,31,56,0.45)', flex: 1, justifyContent: 'flex-end' },
  pressed: { opacity: 0.85 },
  problem: { color: COLORS.red, fontFamily: FONTS.bodyMedium, fontSize: 13 },
  resetBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 12,
    flex: 1,
    paddingVertical: 13,
  },
  resetText: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 14 },
  saveBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    flex: 1,
    paddingVertical: 13,
  },
  saveText: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 14 },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
  },
  sheetTall: { height: '92%' },
  title: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 17 },
});
