// Ficheiro: src/screens/admin/AdminContentScreen.tsx | Função: admin edita os textos da app e as páginas legais
// A RLS de app_content só deixa escrever a admins; o ecrã apenas esconde o que não serviria.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { buildCatalog, LEGAL_PAGES, originalText } from '@i18n/catalog';
import type { ContentLocale, ContentRow } from '@i18n/overrides';
import { loadContentValue, refreshContent, saveContentValue } from '@services/content.service';
import { useAuthStore } from '@store/authStore';
import { useUiHostStore } from '@store/uiHostStore';
import ContentEditSheet, { EditTarget } from '@components/admin/ContentEditSheet';

const LOCALES: { value: ContentLocale; label: string }[] = [
  { value: 'pt', label: 'Português' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'en', label: 'Inglês' },
];

const LEGAL_SECTION = 'Páginas legais';
const CATALOG = buildCatalog();

interface Item {
  key: string;
  text: string;
  original: string | null;
  isEdited: boolean;
  translated: boolean;
}

function searchable(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export default function AdminContentScreen() {
  const isAdmin = useAuthStore((s) => s.user?.isAdmin === true);
  const showToast = useUiHostStore((s) => s.showToast);

  const [locale, setLocale] = useState<ContentLocale>('pt');
  const [query, setQuery] = useState('');
  const [openSection, setOpenSection] = useState<string | null>(LEGAL_SECTION);
  const [rows, setRows] = useState<ContentRow[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [target, setTarget] = useState<EditTarget | null>(null);
  const [saving, setSaving] = useState(false);
  // Página pedida por último: ignora respostas de páginas entretanto fechadas.
  const pageRequest = useRef(0);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setRows(await refreshContent());
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const sections = useMemo(() => {
    const editsIn = (l: ContentLocale) =>
      new Map((rows ?? []).filter((r) => r.locale === l).map((r) => [r.key, r.value]));
    const edits = editsIn(locale);
    const ptEdits = editsIn('pt');
    const bySection = new Map<string, Item[]>();
    // As páginas legais existem em 'pt' e 'en'; o Brasil usa a versão 'pt'.
    if (locale !== 'pt-BR') {
      bySection.set(
        LEGAL_SECTION,
        LEGAL_PAGES.map((p) => ({
          key: p.key,
          text: p.label,
          original: null,
          isEdited: false,
          translated: true,
        })),
      );
    }
    for (const entry of CATALOG) {
      const own = originalText(entry.key, locale);
      // Sem texto próprio, a app mostra o português, já com as edições do admin.
      const original = own ?? ptEdits.get(entry.key) ?? originalText(entry.key, 'pt') ?? '';
      const edited = edits.get(entry.key);
      const item: Item = {
        key: entry.key,
        text: edited ?? original,
        original,
        isEdited: edited !== undefined,
        translated: locale !== 'en' || own !== null || edited !== undefined,
      };
      const list = bySection.get(entry.section);
      if (list) list.push(item);
      else bySection.set(entry.section, [item]);
    }

    const needle = searchable(query.trim());
    return [...bySection]
      .map(([title, items]) => {
        const matches = needle
          ? items.filter((i) => searchable(`${i.text} ${i.original ?? ''}`).includes(needle))
          : items;
        const isOpen = needle !== '' || title === openSection;
        return { title, count: matches.length, isOpen, data: isOpen ? matches : [] };
      })
      .filter((s) => s.count > 0);
  }, [rows, locale, query, openSection]);

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.center}>
          <Ionicons name="lock-closed" size={40} color={COLORS.text3} />
          <Text style={styles.centerText}>Esta área é apenas para administradores.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const closeSheet = () => {
    pageRequest.current += 1;
    setTarget(null);
  };

  const openItem = async (item: Item) => {
    if (item.original !== null) {
      setTarget({
        key: item.key,
        title: 'Editar texto',
        original: item.original,
        value: item.text,
        isEdited: item.isEdited,
      });
      return;
    }
    const page = { key: item.key, title: item.text, original: null, isEdited: false };
    const request = ++pageRequest.current;
    setTarget({ ...page, value: null });
    try {
      const value = await loadContentValue(item.key, locale);
      if (request === pageRequest.current) setTarget({ ...page, value: value ?? '' });
    } catch {
      if (request !== pageRequest.current) return;
      setTarget(null);
      showToast({ message: 'Não foi possível abrir a página.', tone: 'error' });
    }
  };

  const handleSave = async (value: string | null) => {
    if (!target || saving) return;
    setSaving(true);
    try {
      await saveContentValue(target.key, locale, value);
      closeSheet();
      showToast({
        message: value === null ? 'Texto original reposto.' : 'Texto guardado.',
        tone: 'success',
      });
      if (target.original !== null) await load();
    } catch {
      showToast({ message: 'Não foi possível guardar. O texto não mudou.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.top}>
        <View style={styles.chips}>
          {LOCALES.map((l) => {
            const active = l.value === locale;
            return (
              <Pressable
                key={l.value}
                onPress={() => setLocale(l.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Procurar um texto"
          placeholderTextColor={COLORS.text3}
          accessibilityLabel="Procurar um texto"
          autoCorrect={false}
          style={styles.search}
        />
      </View>

      {rows === null ? (
        <View style={styles.center}>
          {loadFailed ? (
            <>
              <Text style={styles.centerText}>Não foi possível carregar os textos.</Text>
              <Pressable
                onPress={() => void load()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Text style={styles.chipText}>Tentar de novo</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={COLORS.navy} />
          )}
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Pressable
              onPress={() => setOpenSection(section.isOpen ? null : section.title)}
              disabled={query.trim() !== ''}
              accessibilityRole="button"
              accessibilityState={{ expanded: section.isOpen }}
              style={({ pressed }) => [styles.sectionHeader, pressed && styles.pressed]}
            >
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.count}</Text>
              <Ionicons
                name={section.isOpen ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={COLORS.text2}
              />
            </Pressable>
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => void openItem(item)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Text style={styles.rowText} numberOfLines={3}>
                {item.text}
              </Text>
              {item.isEdited ? <Text style={[styles.badge, styles.badgeEdited]}>Editado</Text> : null}
              {!item.translated ? (
                <Text style={[styles.badge, styles.badgeMissing]}>Por traduzir</Text>
              ) : null}
              <Ionicons name="pencil" size={14} color={COLORS.text3} />
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.centerText}>Nenhum texto encontrado.</Text>}
        />
      )}

      {target ? (
        <ContentEditSheet
          key={`${target.key}:${target.value === null ? 'loading' : 'ready'}`}
          target={target}
          localeLabel={LOCALES.find((l) => l.value === locale)?.label ?? ''}
          saving={saving}
          onClose={closeSheet}
          onSave={(value) => void handleSave(value)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    fontFamily: FONTS.bodyMedium,
    fontSize: 11,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeEdited: { backgroundColor: COLORS.navy, color: COLORS.white },
  badgeMissing: { backgroundColor: COLORS.gray100, color: COLORS.text2 },
  center: { alignItems: 'center', flex: 1, gap: 12, justifyContent: 'center', padding: 24 },
  centerText: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    textAlign: 'center',
  },
  chip: {
    backgroundColor: COLORS.gray100,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: COLORS.navy },
  chipText: { color: COLORS.text, fontFamily: FONTS.bodyMedium, fontSize: 13 },
  chipTextActive: { color: COLORS.white },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 6, padding: 16, paddingBottom: 40 },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  rowText: {
    color: COLORS.text,
    flex: 1,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    lineHeight: 19,
  },
  safe: { backgroundColor: COLORS.surface, flex: 1 },
  search: {
    backgroundColor: COLORS.gray50,
    borderColor: COLORS.border,
    borderRadius: 12,
    borderWidth: 1,
    color: COLORS.text,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sectionCount: { color: COLORS.text3, fontFamily: FONTS.bodyRegular, fontSize: 13 },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 12,
  },
  sectionTitle: { color: COLORS.text, flex: 1, fontFamily: FONTS.soraBold, fontSize: 15 },
  top: { backgroundColor: COLORS.white, gap: 10, padding: 16 },
});
