// Ficheiro: src/screens/home/HomeTabScreen.tsx | Função: toggle Passageiro/Motorista (P6)
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { MMKV } from 'react-native-mmkv';
import { COLORS, FONTS } from '@constants/theme';
import { useT } from '@hooks/useT';
import { useAuthStore } from '@store/authStore';
import { useUiHostStore } from '@store/uiHostStore';
import AppHeader from '@components/ui/AppHeader';
import InviteFriendSheet from '@components/ui/InviteFriendSheet';
import BannerCarousel from '@components/home/BannerCarousel';
import RideCenter from '@components/ride/RideCenter';
import PassengerHomeScreen from '@screens/home/PassengerHomeScreen';
import DriverHomeScreen from '@screens/home/DriverHomeScreen';

type Mode = 'passenger' | 'driver';

const STORAGE = new MMKV({ id: 'ridefriend-ui' });
const KEY_LAST_MODE = 'home.last_mode';

export default function HomeTabScreen() {
  const { t } = useT('screens');
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const showToast = useUiHostStore((s) => s.showToast);
  const [mode, setMode] = useState<Mode>(() => {
    const stored = STORAGE.getString(KEY_LAST_MODE);
    return stored === 'driver' ? 'driver' : 'passenger';
  });
  const [inviteOpen, setInviteOpen] = useState(false);

  useEffect(() => {
    STORAGE.set(KEY_LAST_MODE, mode);
  }, [mode]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        userInitial={user?.name?.[0]}
        userAvatarUrl={user?.avatar ?? null}
        onBellPress={() => showToast({ message: t('header.no_notifications'), tone: 'info' })}
        onQrPress={() => setInviteOpen(true)}
        onAvatarPress={() => navigation.navigate('Profile')}
      />
      <BannerCarousel style={styles.bannerStrip} />
      <ModeToggle mode={mode} onChange={setMode} />
      <RideCenter />
      <View style={styles.body}>
        {mode === 'passenger' ? <PassengerHomeScreen /> : <DriverHomeScreen />}
      </View>

      <InviteFriendSheet visible={inviteOpen} onClose={() => setInviteOpen(false)} />
    </SafeAreaView>
  );
}

interface ToggleProps {
  mode: Mode;
  onChange: (next: Mode) => void;
}

function ModeToggle({ mode, onChange }: ToggleProps) {
  const { t } = useT('ride');
  const [trackWidth, setTrackWidth] = useState(0);
  const offset = useSharedValue(mode === 'driver' ? 1 : 0);

  useEffect(() => {
    offset.value = withTiming(mode === 'driver' ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [mode, offset]);

  // translateX precisa de pixels — calcula metade da largura interna do track.
  const halfTravel = Math.max(0, (trackWidth - 8) / 2);
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value * halfTravel }],
  }));

  return (
    <View style={styles.toggleWrap}>
      <View
        style={styles.toggleTrack}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.toggleIndicator, indicatorStyle]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('mode_passenger')}
          onPress={() => onChange('passenger')}
          style={styles.toggleHalf}
        >
          <Text style={[styles.toggleText, mode === 'passenger' && styles.toggleTextActive]}>
            {t('mode_passenger')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('mode_driver')}
          onPress={() => onChange('driver')}
          style={styles.toggleHalf}
        >
          <Text style={[styles.toggleText, mode === 'driver' && styles.toggleTextActive]}>
            {t('mode_driver')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerStrip: {
    backgroundColor: COLORS.white,
    flexGrow: 0,
    paddingBottom: 4,
    paddingLeft: 16,
    paddingTop: 4,
  },
  body: { flex: 1 },
  safe: { backgroundColor: COLORS.white, flex: 1 },
  toggleHalf: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 10,
    zIndex: 1,
  },
  toggleIndicator: {
    backgroundColor: COLORS.navy,
    borderRadius: 999,
    bottom: 4,
    left: 4,
    position: 'absolute',
    top: 4,
    width: '50%',
  },
  toggleText: {
    color: COLORS.text2,
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  toggleTextActive: {
    color: COLORS.white,
  },
  toggleTrack: {
    backgroundColor: COLORS.gray100,
    borderRadius: 999,
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 4,
    position: 'relative',
  },
  toggleWrap: {
    backgroundColor: COLORS.white,
    paddingBottom: 12,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
});
