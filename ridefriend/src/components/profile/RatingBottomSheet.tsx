// Ficheiro: src/components/profile/RatingBottomSheet.tsx | Função: avaliar contraparte após boleia (P10)
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MMKV } from 'react-native-mmkv';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { supabase } from '@services/supabase';
import { useAuthStore } from '@store/authStore';
import { useUiHostStore } from '@store/uiHostStore';
import SheetOverlay from '@components/ui/SheetOverlay';

const STORAGE = new MMKV({ id: 'ridefriend-ratings' });
const KEY_PREFIX = 'rated:';

const SUGGESTIONS = ['rating.tag_punctual', 'rating.tag_friendly', 'rating.tag_clean', 'rating.tag_talk'] as const;

interface Props {
  visible: boolean;
  rideId: string | null;
  rated: { id: string; name: string } | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

/**
 * hasRated — verifica se já existe registo local para evitar mostrar o sheet outra vez.
 */
export function hasRated(rideId: string): boolean {
  return STORAGE.getBoolean(`${KEY_PREFIX}${rideId}`) === true;
}

export function markRated(rideId: string): void {
  STORAGE.set(`${KEY_PREFIX}${rideId}`, true);
}

export default function RatingBottomSheet({
  visible,
  rideId,
  rated,
  onClose,
  onSubmitted,
}: Props) {
  const { t } = useT('screens');
  const { user } = useAuthStore();
  const showToast = useUiHostStore((s) => s.showToast);

  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const fullComment = useMemo(() => {
    const tagText = Array.from(tags, (tag) => t(tag)).join(' · ');
    return [tagText, comment.trim()].filter(Boolean).join(' — ');
  }, [tags, comment, t]);

  const reset = useCallback(() => {
    setScore(0);
    setComment('');
    setTags(new Set());
  }, []);

  const handleClose = () => {
    reset();
    onClose();
  };

  const toggleTag = (tag: string) => {
    setTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const handleSubmit = useCallback(async () => {
    if (!user || !rated || !rideId) return;
    if (score < 1 || score > 5) {
      showToast({ message: t('rating.pick_star'), tone: 'info' });
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from('ratings').insert({
        ride_id: rideId,
        rater_id: user.id,
        rated_id: rated.id,
        score,
        comment: fullComment.length > 0 ? fullComment : null,
      });
      if (error) {
        if (error.code === '23505') {
          markRated(rideId);
          showToast({ message: t('rating.already'), tone: 'info' });
        } else {
          throw error;
        }
      } else {
        markRated(rideId);
        showToast({ message: t('rating.sent'), tone: 'success' });
        onSubmitted?.();
      }
      reset();
      onClose();
    } catch (e) {
      const message = e instanceof Error ? e.message : t('rating.failed');
      showToast({ message, tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  }, [user, rated, rideId, score, fullComment, showToast, onClose, onSubmitted, reset, t]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <SheetOverlay style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>{t('rating.title')}</Text>
          {rated ? <Text style={styles.subtitle}>{t('rating.with', { name: rated.name })}</Text> : null}

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => setScore(n)}
                style={({ pressed }) => [styles.star, pressed && styles.starPressed]}
              >
                <Text style={[styles.starText, n <= score && styles.starTextActive]}>★</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.tagsRow}>
            {SUGGESTIONS.map((tag) => {
              const active = tags.has(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleTag(tag)}
                  style={[styles.tag, active && styles.tagActive]}
                >
                  <Text style={[styles.tagText, active && styles.tagTextActive]}>{t(tag)}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            placeholder={t('rating.comment')}
            placeholderTextColor={COLORS.text3}
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={500}
            style={styles.input}
          />

          <View style={styles.actions}>
            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>{t('rating.later')}</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={submitting || score === 0}
              style={({ pressed }) => [
                styles.btn,
                styles.btnPrimary,
                pressed && styles.pressed,
                (submitting || score === 0) && styles.disabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.btnPrimaryText}>{t('rating.submit', { name: rated?.name ?? '' })}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </SheetOverlay>
    </Modal>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { alignItems: 'center', borderRadius: 14, flex: 1, paddingVertical: 13 },
  btnGhost: { backgroundColor: COLORS.gray100 },
  btnGhostText: { color: COLORS.text2, fontFamily: FONTS.soraBold, fontSize: 13 },
  btnPrimary: { backgroundColor: COLORS.navy },

  btnPrimaryText: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 13 },
  disabled: { opacity: 0.6 },
  handle: { alignSelf: 'center', backgroundColor: COLORS.gray200, borderRadius: 2, height: 4, width: 40 },
  input: {
    backgroundColor: COLORS.gray50,
    borderColor: COLORS.border,
    borderRadius: 14,
    borderWidth: 1,
    color: COLORS.text,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    minHeight: 70,
    padding: 12,
    textAlignVertical: 'top',
  },
  overlay: { backgroundColor: 'rgba(13,31,56,0.55)' },

  pressed: { opacity: 0.9 },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: 14,
    padding: 22,
    paddingBottom: 32,
  },
  star: { padding: 4 },
  starPressed: { transform: [{ scale: 0.92 }] },
  starText: { color: COLORS.gray300, fontFamily: FONTS.soraBold, fontSize: 40 },

  starTextActive: { color: COLORS.amber },

  starsRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  subtitle: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13, marginTop: -10 },
  tag: {
    backgroundColor: COLORS.gray100,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tagActive: { backgroundColor: COLORS.navy },
  tagText: { color: COLORS.text2, fontFamily: FONTS.bodySemi, fontSize: 12 },
  tagTextActive: { color: COLORS.white },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  title: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 20 },
});
