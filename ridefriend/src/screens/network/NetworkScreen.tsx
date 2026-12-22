// Ficheiro: src/screens/network/NetworkScreen.tsx | Função: rede com hero card + acções por linha (Ligar/Convidar/Editar)
// Ref. mockup: ecrã "A Tua Rede" com cartão navy + listagem por grupo + 3 acções por contacto.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { useContacts, ContactRow } from '@hooks/useContacts';
import { useInviteCode } from '@hooks/useInviteCode';
import { useContactRequests } from '@hooks/useContactRequests';
import { useT } from '@hooks/useT';
import { useLocation } from '@hooks/useLocation';
import { useUiHostStore } from '@store/uiHostStore';
import AvatarBadge from '@components/ui/AvatarBadge';
import SOSButton from '@components/ui/SOSButton';
import SOSConfirmSheet from '@components/sos/SOSConfirmSheet';
import AddContactSheet from '@components/network/AddContactSheet';
import EditContactSheet from '@components/network/EditContactSheet';
import ContactActionsSheet from '@components/network/ContactActionsSheet';
import { ContactGroup } from '@types/index';

const GROUP_ORDER: ContactGroup[] = ['family', 'friend', 'colleague', 'neighbour'];

export default function NetworkScreen() {
  const navigation = useNavigation<any>();
  const { myLocation } = useLocation();
  const myCoords = useMemo(
    () => (myLocation ? { lat: myLocation.lat, lng: myLocation.lng } : null),
    [myLocation],
  );
  const { contacts, byGroup, isLoading, refresh, removeContact, updateContact } =
    useContacts(myCoords);
  const { t } = useT('ride');
  const {
    pending: pendingRequests,
    declined: declinedRequests,
    refresh: refreshRequests,
  } = useContactRequests();

  // Ao voltar a este separador, um pedido pode já ter sido aceite (por nós ou pelo outro).
  useEffect(
    () =>
      navigation.addListener('focus', () => {
        void refresh();
        void refreshRequests();
      }),
    [navigation, refresh, refreshRequests],
  );

  const showConfirm = useUiHostStore((s) => s.showConfirm);
  const showToast = useUiHostStore((s) => s.showToast);

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ContactRow | null>(null);
  const [actionsTarget, setActionsTarget] = useState<ContactRow | null>(null);
  const [sosOpen, setSosOpen] = useState(false);

  const activeCount = contacts.filter((c) => c.status !== 'offline').length;
  const { buildMessage } = useInviteCode();

  const handleInvite = useCallback(
    async (c: ContactRow) => {
      if (c.hasAccount) {
        showToast({
          message: c.isPending
            ? t('screens:network.invite_pending', { name: c.name })
            : t('screens:network.already_on_app', { name: c.name }),
          tone: 'info',
        });
        return;
      }
      const phone = c.phone.replace(/[^+\d]/g, '').replace(/^\+/, '');
      const text = buildMessage(c.name);
      if (!text) {
        showToast({ message: t('invite_code_failed'), tone: 'error' });
        return;
      }
      const wa = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(text)}`;
      try {
        const can = await Linking.canOpenURL(wa);
        if (can) {
          await Linking.openURL(wa);
          return;
        }
      } catch {
        // continua para fallback
      }
      try {
        await Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`);
        return;
      } catch {
        // continua para fallback
      }
      try {
        await Share.share({ message: text });
      } catch {
        /* utilizador cancelou */
      }
    },
    [buildMessage, showToast, t],
  );

  const handleSaveEdit = useCallback(
    async (patch: { name: string; phone: string; group: ContactGroup }) => {
      if (!editTarget) return;
      try {
        await updateContact(editTarget.id, patch);
        showToast({ message: t('screens:network.updated'), tone: 'success' });
      } catch (e) {
        const message = e instanceof Error ? e.message : t('screens:network.update_failed');
        showToast({ message, tone: 'error' });
        throw e;
      }
    },
    [editTarget, updateContact, showToast, t],
  );

  const handleRemoveFromEdit = useCallback(() => {
    if (!editTarget) return;
    const c = editTarget;
    showConfirm({
      title: t('screens:network.remove_title'),
      message: t('screens:network.remove_body', { name: c.name }),
      confirmLabel: t('screens:network.remove_confirm'),
      cancelLabel: t('common:cancel'),
      destructive: true,
      onConfirm: async () => {
        try {
          await removeContact(c.id);
          showToast({ message: t('screens:network.removed'), tone: 'success' });
        } catch (e) {
          const message = e instanceof Error ? e.message : t('screens:network.remove_failed');
          showToast({ message, tone: 'error' });
        }
      },
    });
  }, [editTarget, removeContact, showConfirm, showToast, t]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => {
              void refresh();
              void refreshRequests();
            }}
            tintColor={COLORS.navy}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="people" size={26} color={COLORS.amber} />
          </View>
          <View style={styles.heroBody}>
            <Text style={styles.heroTitle}>{t('screens:network.title')}</Text>
            <Text style={styles.heroSub}>
              {t(`screens:network.${contacts.length === 1 ? 'contacts_one' : 'contacts_many'}`, {
                n: contacts.length,
              })}
              {' · '}
              {t(`screens:network.${activeCount === 1 ? 'active_one' : 'active_many'}`, {
                n: activeCount,
              })}
            </Text>
          </View>
          <Pressable
            onPress={() => setAddOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('screens:network.add_a11y')}
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
          >
            <Ionicons name="person-add" size={14} color={COLORS.white} />
            <Text style={styles.addBtnText}>{t('screens:network.add')}</Text>
          </Pressable>
        </View>

        {pendingRequests.length > 0 || declinedRequests.length > 0 ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate('ContactRequests')}
            accessibilityRole="button"
            style={styles.requestsRow}
          >
            <Ionicons name="person-add-outline" size={18} color={COLORS.navy} />
            <Text style={styles.requestsText}>{t('contact_requests_title')}</Text>
            {pendingRequests.length > 0 ? (
              <View style={styles.requestsCount}>
                <Text style={styles.requestsCountText}>{pendingRequests.length}</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={COLORS.text3} />
          </TouchableOpacity>
        ) : null}

        {GROUP_ORDER.map((g) => {
          const list = byGroup[g];
          if (list.length === 0) return null;
          return (
            <View key={g} style={styles.section}>
              <Text style={styles.sectionTitle}>{t(`screens:network.group_${g}`)}</Text>
              <View style={styles.rowList}>
                {list.map((c) => (
                  <ContactRowView
                    key={c.id}
                    contact={c}
                    onCallPress={() => {
                      if (c.phone) setActionsTarget(c);
                      else showToast({ message: t('screens:network.no_phone'), tone: 'info' });
                    }}
                    onInvitePress={() => handleInvite(c)}
                    onMorePress={() => setEditTarget(c)}
                  />
                ))}
              </View>
            </View>
          );
        })}

        {contacts.length === 0 && !isLoading ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('screens:network.empty_title')}</Text>
            <Text style={styles.emptyBody}>{t('screens:network.empty_body')}</Text>
          </View>
        ) : null}
      </ScrollView>

      <SOSButton onLongPress={() => setSosOpen(true)} />

      <SOSConfirmSheet
        visible={sosOpen}
        myLocation={myLocation ? { lat: myLocation.lat, lng: myLocation.lng } : null}
        onClose={() => setSosOpen(false)}
        onConfigureContact={() => navigation.navigate('EmergencyContact')}
      />

      <AddContactSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={() => {
          setAddOpen(false);
          void refresh();
          void refreshRequests();
        }}
      />

      <EditContactSheet
        visible={editTarget !== null}
        contact={editTarget}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveEdit}
        onRemove={handleRemoveFromEdit}
      />

      <ContactActionsSheet
        visible={actionsTarget !== null}
        contactName={actionsTarget?.name ?? ''}
        contactPhone={actionsTarget?.phone ?? ''}
        onClose={() => setActionsTarget(null)}
      />
    </SafeAreaView>
  );
}

interface RowProps {
  contact: ContactRow;
  onCallPress: () => void;
  onInvitePress: () => void;
  onMorePress: () => void;
}

function ContactRowView({ contact, onCallPress, onInvitePress, onMorePress }: RowProps) {
  const { t } = useT('screens');
  const hasAccount = contact.hasAccount;
  const statusLine = contact.isPending
    ? t('screens:network.status_waiting')
    : hasAccount
    ? contact.status === 'offline'
      ? t('screens:network.status_not_sharing')
      : `${t('screens:network.status_available')}${contact.distanceKm !== null ? ` · ${contact.distanceKm.toFixed(1)} km` : ''}`
    : t('screens:network.status_no_app');

  return (
    <View style={styles.row}>
      <AvatarBadge name={contact.name} group={contact.group} status={contact.status} />

      <View style={styles.rowBody}>
        <View style={styles.rowNameLine}>
          <Text style={styles.rowName} numberOfLines={1}>
            {contact.name}
          </Text>
          {hasAccount ? (
            <View style={styles.badgeJoined}>
              <Ionicons name="checkmark-circle" size={11} color="#047857" />
              <Text style={styles.badgeJoinedText}>{t('screens:network.badge_joined')}</Text>
            </View>
          ) : (
            <View style={styles.badgePhantom}>
              <Text style={styles.badgePhantomText}>{t('screens:network.badge_no_account')}</Text>
            </View>
          )}
        </View>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {statusLine}
        </Text>
      </View>

      <View style={styles.actions}>
        <ActionButton onPress={onCallPress} accessibilityLabel={t('screens:network.contact_a11y', { name: contact.name })}>
          <Ionicons name="call" size={15} color={COLORS.navy} />
        </ActionButton>
        <ActionButton
          onPress={onInvitePress}
          accessibilityLabel={
            hasAccount
              ? t('screens:network.already_on_app', { name: contact.name })
              : t('screens:network.invite_a11y', { name: contact.name })
          }
          tint={hasAccount ? undefined : 'amber'}
          dim={hasAccount}
        >
          <Ionicons
            name="person-add"
            size={15}
            color={hasAccount ? COLORS.text3 : COLORS.white}
          />
        </ActionButton>
        <ActionButton onPress={onMorePress} accessibilityLabel={t('screens:network.edit_a11y', { name: contact.name })}>
          <Ionicons name="ellipsis-vertical" size={15} color={COLORS.navy} />
        </ActionButton>
      </View>
    </View>
  );
}

interface ActionBtnProps {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  tint?: 'amber';
  dim?: boolean;
}

function ActionButton({ onPress, accessibilityLabel, children, tint, dim }: ActionBtnProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.actionBtn,
        tint === 'amber' && styles.actionBtnAmber,
        dim && styles.actionBtnDim,
        pressed && styles.pressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actionBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  actionBtnAmber: { backgroundColor: COLORS.amber },

  actionBtnDim: { opacity: 0.55 },
  actions: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  addBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.soraBold,
    fontSize: 12,
  },
  badgeJoined: {
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeJoinedText: {
    color: '#047857',
    fontFamily: FONTS.bodySemi,
    fontSize: 10,
  },
  badgePhantom: {
    backgroundColor: COLORS.gray100,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },

  badgePhantomText: {
    color: COLORS.text2,
    fontFamily: FONTS.bodySemi,
    fontSize: 10,
  },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 32 },
  emptyBody: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13 },

  emptyTitle: { color: COLORS.text, fontFamily: FONTS.soraBold, fontSize: 15 },
  hero: {
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  heroBody: { flex: 1, gap: 2 },
  heroIconWrap: {
    alignItems: 'center',
    backgroundColor: 'rgba(217,119,6,0.18)',
    borderRadius: 12,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.75)',
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
  },
  heroTitle: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 18 },
  pressed: { opacity: 0.85 },
  requestsCount: {
    alignItems: 'center',
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  requestsCountText: { color: COLORS.white, fontFamily: FONTS.soraBold, fontSize: 12 },
  requestsRow: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
    padding: 14,
  },
  requestsText: { color: COLORS.text, flex: 1, fontFamily: FONTS.soraBold, fontSize: 14 },
  row: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowBody: { flex: 1, gap: 4 },

  rowList: { gap: 8 },
  rowMeta: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
  },
  rowName: {
    color: COLORS.text,
    flexShrink: 1,
    fontFamily: FONTS.soraBold,
    fontSize: 14,
  },
  rowNameLine: { alignItems: 'center', flexDirection: 'row', gap: 6 },

  safe: { backgroundColor: COLORS.surface, flex: 1 },
  scroll: { gap: 4, padding: 16, paddingBottom: 120 },
  section: { gap: 8, marginBottom: 12 },

  sectionTitle: {
    color: COLORS.text2,
    fontFamily: FONTS.soraBold,
    fontSize: 12,
    letterSpacing: 0.08 * 12,
    paddingHorizontal: 4,
  },
});
