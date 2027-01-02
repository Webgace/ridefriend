// Ficheiro: src/components/driver/RouteInput.tsx | Função: modal de pesquisa de destino com Nominatim/Google (P6)
// Ref. mockup: layout "MODO MOTORISTA — Route Input" no RideFriend_Design_Reference.txt
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { searchAddress } from '@services/geocoding.service';
import { GeoResult } from '@types/index';
import SheetOverlay from '@components/ui/SheetOverlay';

const SEARCH_DEBOUNCE_MS = 500;
const MIN_QUERY_LENGTH = 2;

interface Props {
  visible: boolean;
  nearLat: number | null;
  nearLng: number | null;
  recents: GeoResult[];
  onSelect: (geo: GeoResult) => void;
  onClose: () => void;
}

export default function RouteInput({
  visible,
  nearLat,
  nearLng,
  recents,
  onSelect,
  onClose,
}: Props) {
  const { t } = useT('ride');
  const { t: tCommon } = useT('common');
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<GeoResult | null>(null);
  const [searched, setSearched] = useState<'none' | 'done' | 'failed'>('none');

  // Debounce 500ms — alinhado com o spec do P6.
  useEffect(() => {
    if (!visible) return;
    setSearched('none');
    if (query.trim().length < MIN_QUERY_LENGTH || nearLat === null || nearLng === null) {
      setResults([]);
      setLoading(false);
      return;
    }
    let stale = false;
    setLoading(true);
    const id = setTimeout(async () => {
      let found: GeoResult[] = [];
      let failed = false;
      try {
        found = await searchAddress(query.trim(), nearLat, nearLng);
      } catch {
        failed = true;
      }
      // Resposta de um texto que entretanto mudou: não substitui a lista actual.
      if (stale) return;
      setResults(found);
      setSearched(failed ? 'failed' : 'done');
      setLoading(false);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [query, nearLat, nearLng, visible]);

  // Reset ao fechar — evita flash de resultados antigos quando reabre.
  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      setSelected(null);
    }
  }, [visible]);

  const isSearch = query.trim().length >= MIN_QUERY_LENGTH;
  const data = isSearch ? results : recents;

  const handleChangeQuery = (text: string) => {
    setQuery(text);
    setSelected(null);
  };

  const handlePick = (item: GeoResult) => {
    setSelected(item);
    Keyboard.dismiss();
  };

  // Por coordenadas: em andamento a pesquisa repete-se e devolve objectos novos.
  const isSelected = (item: GeoResult) =>
    item.lat === selected?.lat && item.lng === selected?.lng;

  let hint: string | null = null;
  if (isSearch && (nearLat === null || nearLng === null)) hint = t('trip_error_no_location');
  else if (isSearch && searched === 'failed') hint = t('driver_route_search_failed');
  else if (isSearch && searched === 'done' && results.length === 0) hint = t('driver_route_no_results');
  else if (data.length > 0 && !selected) hint = t('driver_route_pick_hint');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <SheetOverlay style={styles.overlay}>
        <View style={[styles.card, { marginTop: insets.top + 12 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('driver_route_label')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
              <Text style={styles.close}>{tCommon('close')}</Text>
            </Pressable>
          </View>
          <TextInput
            placeholder={t('driver_route_search_hint')}
            placeholderTextColor={COLORS.text3}
            value={query}
            onChangeText={handleChangeQuery}
            style={styles.input}
            autoFocus
          />
          {/* Logo por baixo do campo, e não no fundo: o teclado nunca o tapa. */}
          <Pressable
            onPress={() => selected && onSelect(selected)}
            disabled={!selected}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.continueBtn,
              !selected && styles.continueBtnDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.continueText}>{t('driver_route_continue')}</Text>
          </Pressable>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          {!isSearch && recents.length > 0 ? (
            <Text style={styles.section}>{t('driver_route_recents')}</Text>
          ) : null}
          {loading ? <ActivityIndicator color={COLORS.navy} style={styles.loading} /> : null}
          <FlatList
            data={data}
            extraData={selected}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item, idx) => `${item.lat},${item.lng}-${idx}`}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => handlePick(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected(item) }}
                style={({ pressed }) => [
                  styles.row,
                  isSelected(item) && styles.rowSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.name} numberOfLines={1}>
                  {item.shortName || item.displayName}
                </Text>
                {item.shortName && item.shortName !== item.displayName ? (
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.displayName}
                  </Text>
                ) : null}
              </Pressable>
            )}
          />
        </View>
      </SheetOverlay>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  close: { color: COLORS.amber, fontFamily: FONTS.bodySemi, fontSize: 14 },
  continueBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    marginTop: 12,
    paddingVertical: 14,
  },
  continueBtnDisabled: { backgroundColor: COLORS.gray400 },
  continueText: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 14 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  hint: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13, marginTop: 10 },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    color: COLORS.text,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  list: { flex: 1, marginTop: 8 },
  loading: { marginVertical: 12 },
  meta: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 12 },
  name: { color: COLORS.text, fontFamily: FONTS.bodySemi, fontSize: 14 },
  overlay: { backgroundColor: 'rgba(13,31,56,0.45)' },
  pressed: { opacity: 0.85 },
  row: {
    borderBottomColor: COLORS.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  rowSelected: { backgroundColor: COLORS.greenLight, borderRadius: 12 },
  section: {
    color: COLORS.text2,
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
    marginTop: 14,
  },
  title: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 16 },
});
