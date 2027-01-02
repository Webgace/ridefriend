// Ficheiro: src/screens/settings/SettingsScreen.tsx | Função: definições da app (P10 v2)
// Persistência local via MMKV; quando o backend tiver tabela de preferências, sincronizar.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { MMKV } from 'react-native-mmkv';
import { publicLink } from '@config/publicLinks';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { useAuthStore } from '@store/authStore';
import { useUiHostStore } from '@store/uiHostStore';
import { useAppConfig } from '@hooks/useAppConfig';
import { deleteAccount } from '@services/account.service';
import {
  loadLocationVisibility,
  saveLocationVisibility,
  type LocationVisibility,
} from '@services/privacy.service';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const STORAGE = new MMKV({ id: 'ridefriend-settings' });

type NotifKey = 'driver_approaching' | 'passenger_at_stop' | 'sos_alert' | 'ride_request';

const NOTIF_ROWS: { key: NotifKey; labelKey: string; icon: IoniconName }[] = [
  { key: 'driver_approaching', labelKey: 'settings.notif_driver', icon: 'car-outline' },
  { key: 'passenger_at_stop', labelKey: 'settings.notif_passenger', icon: 'people-outline' },
  { key: 'sos_alert', labelKey: 'settings.notif_sos', icon: 'warning-outline' },
  { key: 'ride_request', labelKey: 'settings.notif_ride', icon: 'hand-right-outline' },
];

const PRIVACY_ROWS: { key: LocationVisibility; labelKey: string; subKey: string }[] = [
  { key: 'all', labelKey: 'settings.privacy_all', subKey: 'settings.privacy_all_sub' },
  { key: 'family', labelKey: 'settings.privacy_family', subKey: 'settings.privacy_family_sub' },
  { key: 'none', labelKey: 'settings.privacy_none', subKey: 'settings.privacy_none_sub' },
];

interface VehicleData {
  plate: string;
  model: string;
  seats: string;
}

function loadJson<T>(key: string, fallback: T): T {
  const raw = STORAGE.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function SettingsScreen() {
  const { t } = useT('screens');
  const navigation = useNavigation<any>();
  const { user, session } = useAuthStore();
  const showConfirm = useUiHostStore((s) => s.showConfirm);
  const showToast = useUiHostStore((s) => s.showToast);
  const { config: appConfig } = useAppConfig();

  const openExternal = useCallback(
    (url: string | null | undefined, missingLabel: string) => {
      if (!url) {
        showToast({ message: t('settings.link_missing', { label: missingLabel }), tone: 'info' });
        return;
      }
      Linking.openURL(url).catch(() =>
        showToast({ message: t('settings.link_failed'), tone: 'error' }),
      );
    },
    [showToast, t],
  );

  const [notifs, setNotifs] = useState<Record<NotifKey, boolean>>(
    () =>
      loadJson('settings.notifs', {
        driver_approaching: true,
        passenger_at_stop: true,
        sos_alert: true,
        ride_request: true,
      } as Record<NotifKey, boolean>),
  );
  // null = ainda não lida da BD (nenhuma opção aparece marcada).
  const [privacy, setPrivacy] = useState<LocationVisibility | null>(null);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [vehicle, setVehicle] = useState<VehicleData>(() =>
    loadJson<VehicleData>('settings.vehicle', { plate: '', model: '', seats: '' }),
  );

  useEffect(() => {
    STORAGE.set('settings.notifs', JSON.stringify(notifs));
  }, [notifs]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadLocationVisibility(userId)
      .then((value) => {
        if (!cancelled) setPrivacy(value);
      })
      .catch(() => {
        if (!cancelled) {
          showToast({ message: t('settings.privacy_read_failed'), tone: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId, showToast, t]);

  const handlePrivacyChange = async (next: LocationVisibility) => {
    if (!userId || savingPrivacy || next === privacy) return;
    setSavingPrivacy(true);
    try {
      await saveLocationVisibility(userId, next);
      setPrivacy(next);
    } catch {
      showToast({ message: t('settings.privacy_save_failed'), tone: 'error' });
    } finally {
      setSavingPrivacy(false);
    }
  };

  useEffect(() => {
    STORAGE.set('settings.vehicle', JSON.stringify(vehicle));
  }, [vehicle]);

  const toggleNotif = (key: NotifKey) => {
    setNotifs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDeleteAccount = useCallback(() => {
    showConfirm({
      title: t('settings.delete_title'),
      message:
        t('settings.delete_body') +
        (session?.user?.app_metadata?.provider === 'apple'
          ? `\n\n${t('settings.delete_apple')}`
          : ''),
      confirmLabel: t('settings.delete_confirm'),
      cancelLabel: t('common:cancel'),
      destructive: true,
      onConfirm: async () => {
        if (!user) return;
        try {
          await deleteAccount();
          showToast({ message: t('settings.deleted'), tone: 'success' });
        } catch (e) {
          console.error('deleteAccount error:', e);
          showToast({
            message: t('settings.delete_failed'),
            tone: 'error',
            durationMs: 4500,
          });
        }
      },
    });
  }, [user, session, showConfirm, showToast, t]);

  const handleExport = useCallback(() => {
    // Pedido por email: é o canal descrito na Política de Privacidade.
    const email = appConfig.privacy_email || appConfig.support_email;
    const subject = encodeURIComponent(t('settings.export_subject'));
    openExternal(email ? `mailto:${email}?subject=${subject}` : null, t('settings.support_email'));
  }, [appConfig.privacy_email, appConfig.support_email, openExternal, t]);

  const appVersion =
    Constants.expoConfig?.version ?? Constants.manifest2?.extra?.expoClient?.version ?? '0.0.0';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section title={t('settings.section_notifications')}>
          {NOTIF_ROWS.map((r, i) => (
            <Row
              key={r.key}
              icon={r.icon}
              label={t(r.labelKey)}
              isFirst={i === 0}
              right={
                <Switch
                  value={notifs[r.key]}
                  onValueChange={() => toggleNotif(r.key)}
                  trackColor={{ false: COLORS.gray300, true: COLORS.navy }}
                  thumbColor={COLORS.white}
                />
              }
            />
          ))}
        </Section>

        <Section title={t('settings.section_privacy')} hint={t('settings.privacy_hint')}>
          {PRIVACY_ROWS.map((r, i) => {
            const active = privacy === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => handlePrivacyChange(r.key)}
                disabled={privacy === null || savingPrivacy}
                accessibilityRole="button"
                accessibilityLabel={t(r.labelKey)}
                style={({ pressed }) => [
                  styles.row,
                  i === 0 && styles.rowFirst,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowBody}>
                  <Text style={styles.rowLabel}>{t(r.labelKey)}</Text>
                  <Text style={styles.rowSub}>{t(r.subKey)}</Text>
                </View>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </Section>

        <Section title={t('settings.section_vehicle')} hint={t('settings.vehicle_hint')}>
          <Field
            label={t('settings.plate')}
            value={vehicle.plate}
            placeholder="AA-12-BB"
            onChangeText={(plate) => setVehicle((v) => ({ ...v, plate }))}
            autoCapitalize="characters"
            isFirst
          />
          <Field
            label={t('settings.model')}
            value={vehicle.model}
            placeholder="Toyota Corolla"
            onChangeText={(model) => setVehicle((v) => ({ ...v, model }))}
          />
          <Field
            label={t('settings.seats')}
            value={vehicle.seats}
            placeholder="4"
            onChangeText={(seats) => setVehicle((v) => ({ ...v, seats }))}
            keyboardType="number-pad"
          />
        </Section>

        <Section title={t('settings.section_safety')}>
          <NavRow
            icon="shield-checkmark-outline"
            label={t('settings.emergency_contact')}
            onPress={() => navigation.navigate('EmergencyContact')}
            isFirst
          />
        </Section>

        <Section title={t('settings.section_account')}>
          <NavRow
            icon="download-outline"
            label={t('settings.export')}
            onPress={handleExport}
            isFirst
          />
          <NavRow
            icon="trash-outline"
            label={t('settings.delete')}
            onPress={handleDeleteAccount}
            destructive
          />
        </Section>

        <Section title={t('settings.section_about')}>
          <Row
            icon="phone-portrait-outline"
            label={t('settings.version')}
            isFirst
            right={<Text style={styles.aboutValue}>{appVersion}</Text>}
          />
          <NavRow
            icon="globe-outline"
            label={t('settings.website')}
            onPress={() => openExternal(publicLink(appConfig, 'website_url'), t('settings.website'))}
          />
          <NavRow
            icon="help-circle-outline"
            label={t('settings.support')}
            onPress={() => openExternal(publicLink(appConfig, 'support_url'), t('settings.support'))}
          />
          <NavRow
            icon="mail-outline"
            label={t('settings.support_email')}
            onPress={() =>
              openExternal(
                appConfig.support_email ? `mailto:${appConfig.support_email}` : null,
                t('settings.support_email'),
              )
            }
          />
          <NavRow
            icon="document-text-outline"
            label={t('settings.terms')}
            onPress={() => openExternal(publicLink(appConfig, 'terms_url'), t('settings.terms'))}
          />
          <NavRow
            icon="lock-closed-outline"
            label={t('settings.privacy_policy')}
            onPress={() =>
              openExternal(publicLink(appConfig, 'privacy_url'), t('settings.privacy_policy'))
            }
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

interface RowProps {
  icon?: IoniconName;
  label: string;
  right?: React.ReactNode;
  isFirst?: boolean;
}

function Row({ icon, label, right, isFirst }: RowProps) {
  return (
    <View style={[styles.row, isFirst && styles.rowFirst]}>
      {icon ? (
        <View style={styles.rowIconWrap}>
          <Ionicons name={icon} size={18} color={COLORS.navy} />
        </View>
      ) : null}
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>{right}</View>
    </View>
  );
}

interface NavRowProps {
  icon: IoniconName;
  label: string;
  onPress: () => void;
  isFirst?: boolean;
  destructive?: boolean;
}

function NavRow({ icon, label, onPress, isFirst, destructive }: NavRowProps) {
  const tint = destructive ? COLORS.red : COLORS.navy;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, isFirst && styles.rowFirst, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.rowIconWrap,
          destructive ? { backgroundColor: COLORS.redLight } : null,
        ]}
      >
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <Text style={[styles.rowLabel, destructive && { color: COLORS.red }]}>{label}</Text>
      <View style={styles.rowRight}>
        <Ionicons name="chevron-forward" size={16} color={destructive ? COLORS.red : COLORS.text3} />
      </View>
    </Pressable>
  );
}

interface FieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  isFirst?: boolean;
  autoCapitalize?: 'characters' | 'words' | 'sentences' | 'none';
  keyboardType?: 'default' | 'number-pad' | 'phone-pad';
}

function Field({
  label,
  value,
  placeholder,
  onChangeText,
  isFirst,
  autoCapitalize,
  keyboardType,
}: FieldProps) {
  return (
    <View style={[styles.field, isFirst && styles.rowFirst]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.text3}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        style={styles.fieldInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  aboutValue: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 14 },
  content: { gap: 20, padding: 16, paddingBottom: 64 },

  field: {
    borderTopColor: COLORS.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fieldInput: {
    color: COLORS.text,
    fontFamily: FONTS.bodyRegular,
    fontSize: 14,
    paddingVertical: 4,
  },
  fieldLabel: {
    color: COLORS.text2,
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    letterSpacing: 0.05 * 11,
    textTransform: 'uppercase',
  },
  pressed: { backgroundColor: COLORS.gray50 },

  radio: {
    alignItems: 'center',
    borderColor: COLORS.gray300,
    borderRadius: 11,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  radioActive: { borderColor: COLORS.navy },
  radioDot: { backgroundColor: COLORS.navy, borderRadius: 5, height: 10, width: 10 },
  row: {
    alignItems: 'center',
    borderTopColor: COLORS.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBody: { flex: 1, gap: 2 },
  rowFirst: { borderTopWidth: 0 },
  rowIconWrap: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 10,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },

  rowLabel: {
    color: COLORS.text,
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
  },
  rowRight: { marginLeft: 'auto' },
  rowSub: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
  },

  safe: { backgroundColor: COLORS.surface, flex: 1 },
  section: { gap: 6 },
  sectionBody: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    overflow: 'hidden',
  },

  sectionHint: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    paddingBottom: 2,
    paddingHorizontal: 4,
  },

  sectionTitle: {
    color: COLORS.text2,
    fontFamily: FONTS.soraBold,
    fontSize: 12,
    letterSpacing: 0.06 * 12,
    paddingHorizontal: 4,
    textTransform: 'uppercase',
  },
});
