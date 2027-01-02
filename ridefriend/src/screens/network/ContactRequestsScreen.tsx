// Ficheiro: src/screens/network/ContactRequestsScreen.tsx | Função: ver, aceitar e recusar pedidos de contacto
// Ref. mockup: .p-card (lista) + .sheet (confirmação) no ridefriend.html
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { useContactRequests } from '@hooks/useContactRequests';
import { useT } from '@hooks/useT';
import { useUiHostStore } from '@store/uiHostStore';
import AcceptRequestSheet from '@components/network/AcceptRequestSheet';
import ContactRequestCard from '@components/network/ContactRequestCard';
import type { ContactRequest } from '@services/contactRequests.service';
import type { ContactGroup } from '../../types';

export default function ContactRequestsScreen() {
  const { t } = useT('ride');
  const showToast = useUiHostStore((s) => s.showToast);
  const { pending, declined, isLoading, isError, isSubmitting, refresh, accept, decline } =
    useContactRequests();
  const [acceptTarget, setAcceptTarget] = useState<ContactRequest | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const handleAccept = async (group: ContactGroup) => {
    if (!acceptTarget) return;
    const { requesterId, name } = acceptTarget;
    try {
      await accept(requesterId, group);
      showToast({ message: t('contact_request_accepted', { name }), tone: 'success' });
    } catch {
      showToast({ message: t('contact_request_failed'), tone: 'error' });
    } finally {
      // Fecha também em caso de erro: o toast fica por trás do modal.
      setAcceptTarget(null);
    }
  };

  const handleDecline = async (request: ContactRequest) => {
    try {
      await decline(request.requesterId);
      showToast({ message: t('contact_request_declined'), tone: 'info' });
    } catch {
      showToast({ message: t('contact_request_failed'), tone: 'error' });
    }
  };

  const isEmpty = pending.length === 0 && declined.length === 0;

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.navy}
          />
        }
      >
        {isLoading ? <ActivityIndicator color={COLORS.navy} style={styles.loader} /> : null}

        {isError && isEmpty ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('contact_requests_error')}</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleRefresh}
              accessibilityRole="button"
              style={styles.retry}
            >
              <Text style={styles.retryText}>{t('contact_requests_retry')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!isLoading && !isError && pending.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={36} color={COLORS.text3} />
            <Text style={styles.emptyTitle}>{t('contact_requests_empty')}</Text>
            <Text style={styles.emptyBody}>{t('contact_requests_empty_body')}</Text>
          </View>
        ) : null}

        {pending.map((r) => (
          <ContactRequestCard
            key={r.requesterId}
            request={r}
            disabled={isSubmitting}
            onAccept={() => setAcceptTarget(r)}
            onDecline={() => void handleDecline(r)}
          />
        ))}

        {declined.length > 0 ? (
          <Text style={styles.sectionTitle}>{t('contact_requests_declined_section')}</Text>
        ) : null}
        {declined.map((r) => (
          <ContactRequestCard
            key={r.requesterId}
            request={r}
            disabled={isSubmitting}
            onAccept={() => setAcceptTarget(r)}
          />
        ))}
      </ScrollView>

      <AcceptRequestSheet
        request={acceptTarget}
        submitting={isSubmitting}
        onClose={() => setAcceptTarget(null)}
        onConfirm={(group) => void handleAccept(group)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 24, paddingVertical: 40 },
  emptyBody: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    textAlign: 'center',
  },
  emptyTitle: {
    color: COLORS.text,
    fontFamily: FONTS.soraBold,
    fontSize: 15,
    textAlign: 'center',
  },
  loader: { marginVertical: 40 },
  retry: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryText: { color: COLORS.white, fontFamily: FONTS.bodySemi, fontSize: 14 },
  root: { backgroundColor: COLORS.surface, flex: 1 },
  scroll: { gap: 10, padding: 16, paddingBottom: 40 },
  sectionTitle: {
    color: COLORS.text2,
    fontFamily: FONTS.soraBold,
    fontSize: 12,
    marginTop: 12,
    paddingHorizontal: 4,
  },
});
