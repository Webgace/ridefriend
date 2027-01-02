// Ficheiro: src/components/sos/SOSConfirmSheet.tsx | Função: contagem de 5s, envio do SOS e resultado (P8)
// Com toque simples espera pelo "Enviar agora"; a contagem só arranca se o botão for mantido premido.
// Ref. mockup: layout "SOS Confirm Sheet" no RideFriend_Design_Reference.txt
// O resultado fica no ecrã até ser fechado e só diz que o aviso saiu quando isso
// foi confirmado. Se não saiu, abre a SMS já escrita.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { useAuthStore } from '@store/authStore';
import { useMarketStore } from '@store/marketStore';
import { useEmergencyContactStore } from '@store/emergencyContactStore';
import { getCurrentLocation } from '@services/location.service';
import { sendSos, sosSmsUrl, telUrl, type Coords } from '@services/sos.service';
import SosAction from '@components/sos/SosAction';
import SheetOverlay from '@components/ui/SheetOverlay';

const COUNTDOWN_SECONDS = 5;

type Phase = 'ready' | 'countdown' | 'sending' | 'sent' | 'not_sent';

interface Props {
  visible: boolean;
  /** True: começa logo a contagem e envia sozinho no fim. */
  autoSend: boolean;
  myLocation: Coords | null;
  onClose: () => void;
  /** Quando o utilizador quer configurar um contacto de emergência. */
  onConfigureContact: () => void;
}

const open = (url: string) => void Linking.openURL(url).catch(() => null);

export default function SOSConfirmSheet({
  visible,
  autoSend,
  myLocation,
  onClose,
  onConfigureContact,
}: Props) {
  const { t } = useT('ride');
  const { t: tCommon } = useT('common');
  const user = useAuthStore((s) => s.user);
  const config = useMarketStore((s) => s.config);
  const contact = useEmergencyContactStore((s) => s.contact);

  const [phase, setPhase] = useState<Phase>('ready');
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);

  // Em ref: em movimento a posição muda a toda a hora e não pode reiniciar a contagem.
  const coords = useRef<Coords | null>(null);
  if (myLocation) coords.current = myLocation;

  useEffect(() => {
    if (!visible) return;
    setPhase(autoSend ? 'countdown' : 'ready');
    setSecondsLeft(COUNTDOWN_SECONDS);
    if (!coords.current) {
      void getCurrentLocation().then((pos) => {
        coords.current = coords.current ?? pos;
      });
    }
  }, [visible, autoSend]);

  const smsUrl = useCallback(
    () =>
      contact?.phone
        ? sosSmsUrl(contact.phone, user?.name ?? '', coords.current, config?.locale ?? 'pt')
        : null,
    [contact, user?.name, config?.locale],
  );

  const send = useCallback(async () => {
    if (!contact) return;
    setPhase('sending');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => null);
    const sent = await sendSos(contact, coords.current);
    setPhase(sent ? 'sent' : 'not_sent');
    const url = smsUrl();
    if (!sent && url) open(url);
  }, [contact, smsUrl]);

  const counting = visible && contact !== null && phase === 'countdown';
  useEffect(() => {
    if (!counting) return;
    if (secondsLeft === 0) {
      void send();
      return;
    }
    const id = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(id);
  }, [counting, secondsLeft, send]);

  const emergencyNumber = config?.emergencyNumber ?? '112';
  const beforeSend = phase === 'ready' || phase === 'countdown';
  const name = contact?.name ?? '';
  const sms = smsUrl();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (phase !== 'sending') onClose();
      }}
    >
      <SheetOverlay style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{t('sos_confirm_title')}</Text>

          {!contact ? <Text style={styles.body}>{t('sos_no_contact')}</Text> : null}
          {contact && beforeSend ? (
            <Text style={styles.body}>{t('sos_will_alert', { name })}</Text>
          ) : null}
          {contact && phase === 'countdown' ? (
            <Text style={styles.countdown}>{t('sos_countdown', { seconds: secondsLeft })}</Text>
          ) : null}
          {contact && phase === 'ready' ? (
            <>
              <SosAction primary label={t('sos_send_now')} onPress={() => void send()} />
              <Text style={styles.hint}>{t('sos_hold_hint', { seconds: COUNTDOWN_SECONDS })}</Text>
            </>
          ) : null}
          {phase === 'sending' ? (
            <View style={styles.sending}>
              <ActivityIndicator color={COLORS.red} />
              <Text style={styles.body}>{t('sos_sending')}</Text>
            </View>
          ) : null}
          {phase === 'sent' ? (
            <Text style={styles.body}>
              {t(coords.current ? 'sos_sent' : 'sos_sent_no_location', { name })}
            </Text>
          ) : null}
          {phase === 'not_sent' ? (
            <Text style={styles.body}>{t(sms ? 'sos_not_sent_sms' : 'sos_not_sent', { name })}</Text>
          ) : null}

          <SosAction
            primary
            label={t('sos_call_emergency', { number: emergencyNumber })}
            onPress={() => open(telUrl(emergencyNumber))}
          />
          {contact && phase === 'countdown' ? (
            <SosAction label={t('sos_send_now')} onPress={() => void send()} />
          ) : null}
          {phase === 'sent' || phase === 'not_sent' ? (
            <>
              {contact?.phone ? (
                <SosAction label={t('sos_call', { name })} onPress={() => open(telUrl(contact.phone ?? ''))} />
              ) : null}
              {sms ? <SosAction label={t('sos_send_sms', { name })} onPress={() => open(sms)} /> : null}
            </>
          ) : null}
          {!contact ? (
            <SosAction
              label={t('sos_no_contact_cta')}
              onPress={() => {
                onClose();
                onConfigureContact();
              }}
            />
          ) : null}
          {phase !== 'sending' ? (
            <SosAction label={tCommon(beforeSend ? 'cancel' : 'close')} onPress={onClose} />
          ) : null}
        </View>
      </SheetOverlay>
    </Modal>
  );
}

const styles = StyleSheet.create({
  body: { color: COLORS.text, flexShrink: 1, fontFamily: FONTS.bodyRegular, fontSize: 15 },
  countdown: { color: COLORS.amber, fontFamily: FONTS.soraBold, fontSize: 15, textAlign: 'center' },
  hint: { color: COLORS.text2, fontFamily: FONTS.bodyRegular, fontSize: 13 },
  // eslint-disable-next-line react-native/no-color-literals
  overlay: { backgroundColor: 'rgba(13,31,56,0.55)' },
  sending: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: 12,
    paddingBottom: 28,
    paddingHorizontal: 20,
    paddingTop: 22,
  },
  title: { color: COLORS.red, fontFamily: FONTS.soraBold, fontSize: 20 },
});
