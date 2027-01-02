// Ficheiro: src/components/ui/InviteFriendSheet.tsx | Função: bottom sheet "Convidar Amigo" com código pessoal, QR da loja e envio directo
// Nota: QR via `react-native-qrcode-svg` (lazy require); degrada se o pacote não estiver instalado.
// Só há envio directo (WhatsApp, SMS, folha nativa): o código é pessoal e não deve ser publicado
// em redes abertas, onde qualquer desconhecido o poderia usar para enviar pedidos.
import React, { useCallback } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FontAwesome, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, FONTS } from '@constants/theme';
import { useInviteCode } from '@hooks/useInviteCode';
import { useT } from '@hooks/useT';
import InviteCodeCard from '@components/network/InviteCodeCard';
import SheetOverlay from '@components/ui/SheetOverlay';

interface Props {
  visible: boolean;
  onClose: () => void;
}

type ShareTarget = 'whatsapp' | 'sms' | 'other';

export default function InviteFriendSheet({ visible, onClose }: Props) {
  const { t } = useT('ride');
  const invite = useInviteCode();
  const message = invite.buildMessage();

  const handleShareTo = useCallback(
    async (target: ShareTarget) => {
      if (!message) return;
      const text = encodeURIComponent(message);
      const urls =
        target === 'whatsapp'
          ? [`whatsapp://send?text=${text}`, `https://wa.me/?text=${text}`]
          : target === 'sms'
          ? [`sms:?body=${text}`]
          : [];
      for (const url of urls) {
        try {
          await Linking.openURL(url);
          return;
        } catch {
          // app em falta — tenta a opção seguinte
        }
      }
      try {
        await Share.share({ message });
      } catch {
        /* utilizador cancelou */
      }
    },
    [message],
  );

  let QRView: React.ReactNode;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const QRCode = require('react-native-qrcode-svg').default;
    QRView = (
      <QRCode
        value={invite.downloadUrl}
        size={132}
        color={COLORS.text}
        backgroundColor={COLORS.white}
      />
    );
  } catch {
    QRView = (
      <View style={styles.qrFallback}>
        <Text style={styles.qrFallbackText}>
          Instala `react-native-qrcode-svg` para gerar o QR.
        </Text>
      </View>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SheetOverlay style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={styles.title}>{t('screens:invite.title')}</Text>

          <InviteCodeCard invite={invite} />

          <View style={styles.sharesRow}>
            <ShareCircle
              bg="#25D366"
              label={t('screens:invite.whatsapp')}
              disabled={!message}
              icon={<FontAwesome name="whatsapp" size={22} color={COLORS.white} />}
              onPress={() => void handleShareTo('whatsapp')}
            />
            <ShareCircle
              bg="#9333EA"
              label={t('screens:invite.sms')}
              disabled={!message}
              icon={<MaterialCommunityIcons name="message-text" size={20} color={COLORS.white} />}
              onPress={() => void handleShareTo('sms')}
            />
            <ShareCircle
              bg={COLORS.gray200}
              label={t('invite_share_other')}
              disabled={!message}
              icon={<Ionicons name="share-outline" size={20} color={COLORS.text} />}
              onPress={() => void handleShareTo('other')}
            />
          </View>

          <View style={styles.qrWrap}>{QRView}</View>
          <Text style={styles.hint}>{t('invite_qr_hint')}</Text>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common:close')}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <Text style={styles.closeBtnText}>{t('common:close')}</Text>
          </Pressable>
        </Pressable>
      </SheetOverlay>
    </Modal>
  );
}

interface ShareCircleProps {
  bg: string;
  label: string;
  icon: React.ReactNode;
  disabled: boolean;
  onPress: () => void;
}

function ShareCircle({ bg, label, icon, disabled, onPress }: ShareCircleProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.shareItem,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={[styles.shareCircle, { backgroundColor: bg }]}>{icon}</View>
      <Text style={styles.shareLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  closeBtn: {
    alignItems: 'center',
    backgroundColor: '#EEF1F8',
    borderRadius: 14,
    paddingVertical: 14,
  },
  closeBtnText: {
    color: COLORS.navy,
    fontFamily: FONTS.soraBold,
    fontSize: 14,
  },  disabled: { opacity: 0.5 },
  handle: {
    alignSelf: 'center',
    backgroundColor: COLORS.gray300,
    borderRadius: 2,
    height: 4,
    marginBottom: 4,
    width: 38,
  },
  hint: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    textAlign: 'center',
  },
  overlay: {
    backgroundColor: 'rgba(13,31,56,0.35)',
  },
  pressed: { opacity: 0.85 },

  qrFallback: {
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: 8,
    height: 132,
    justifyContent: 'center',
    padding: 16,
    width: 132,
  },
  qrFallbackText: {
    color: COLORS.text2,
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    textAlign: 'center',
  },
  qrWrap: {
    alignSelf: 'center',
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },

  shareCircle: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },

  shareItem: {
    alignItems: 'center',
    gap: 5,
    width: 72,
  },
  shareLabel: {
    color: COLORS.text2,
    fontFamily: FONTS.bodySemi,
    fontSize: 10,
    maxWidth: 72,
  },
  sharesRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 20,
    justifyContent: 'center',
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 14,
    paddingBottom: 20,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONTS.soraBold,
    fontSize: 17,
    textAlign: 'center',
  },

});
