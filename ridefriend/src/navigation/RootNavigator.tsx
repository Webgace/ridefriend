// Ficheiro: src/navigation/RootNavigator.tsx | Função: AuthStack vs MainTabs com gate de mercado (P1)
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import {
  createBottomTabNavigator,
  BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore, initializeAuthStore } from '@store/authStore';
import { useMarketStore } from '@store/marketStore';
import { COLORS, getTheme } from '@constants/theme';
import { useContactRequests } from '@hooks/useContactRequests';
import { useT } from '@hooks/useT';

// Auth Stack Screens
import PhoneInputScreen from '@screens/auth/PhoneInputScreen';
import OnboardingScreen from '@screens/auth/OnboardingScreen';
import MarketSelectScreen from '@screens/auth/MarketSelectScreen';

// Main Tab Screens — Início, Mapa, Rede, Histórico (Perfil acessível via avatar do AppHeader)
import HomeTabScreen from '@screens/home/HomeTabScreen';
import MapScreen from '@screens/map/MapScreen';
import NetworkScreen from '@screens/network/NetworkScreen';
import ContactRequestsScreen from '@screens/network/ContactRequestsScreen';
import HistoryScreen from '@screens/history/HistoryScreen';
import ProfileScreen from '@screens/profile/ProfileScreen';
import EmergencyContactScreen from '@screens/profile/EmergencyContactScreen';
import SettingsScreen from '@screens/settings/SettingsScreen';
import ReceivedSosHost from '@components/sos/ReceivedSosHost';
import AdminScreen from '@screens/admin/AdminScreen';
import AdminContentScreen from '@screens/admin/AdminContentScreen';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(base: string): BottomTabNavigationOptions['tabBarIcon'] {
  return ({ color, size, focused }) => {
    const name = (focused ? base : `${base}-outline`) as IoniconName;
    return <Ionicons name={name} size={size} color={color} />;
  };
}

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * Auth Stack Navigator — utilizador NÃO autenticado.
 * Inclui: Market Selection, Phone Input (login social).
 * Onboarding fica fora porque só é alcançável já autenticado, via OnboardingStack.
 */
function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animationEnabled: true,
      }}
    >
      <Stack.Screen
        name="MarketSelect"
        component={MarketSelectScreen}
        options={{ animationEnabled: false }}
      />
      <Stack.Screen
        name="PhoneInput"
        component={PhoneInputScreen}
      />
    </Stack.Navigator>
  );
}

/**
 * OnboardingStack — utilizador autenticado mas sem perfil completo em public.users.
 * Único caminho possível: completar o Onboarding. Sem isto, o RootNavigator
 * deixava o utilizador autenticado cair directo no MainStack sem perfil (bug
 * histórico que afectou o primeiro signup Google do admin).
 */
function OnboardingStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
    </Stack.Navigator>
  );
}

/**
 * Main Tabs Navigator
 */
function MainTabs() {
  const { t } = useT('screens');
  const { config } = useMarketStore();
  const theme = getTheme(config?.theme.accentColor);
  const { pending } = useContactRequests();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        tabBarInactiveTintColor: COLORS.text2,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeTabScreen}
        options={{ title: t('screens:tabs.home'), tabBarIcon: tabIcon('home') }}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{ title: t('screens:tabs.map'), tabBarIcon: tabIcon('map') }}
      />
      <Tab.Screen
        name="Network"
        component={NetworkScreen}
        options={{
          title: t('screens:tabs.network'),
          tabBarIcon: tabIcon('people'),
          tabBarBadge: pending.length > 0 ? pending.length : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.amber, color: COLORS.white },
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ title: t('screens:tabs.history'), tabBarIcon: tabIcon('time') }}
      />
    </Tab.Navigator>
  );
}

/**
 * Root Navigator
 * Main entry point for navigation structure
 */
export function RootNavigator() {
  const { isLoading, isAuthenticated, user } = useAuthStore();
  const { isLoaded: marketLoaded, config } = useMarketStore();
  const [appIsReady, setAppIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Initialize both auth and market stores
        await Promise.all([
          initializeAuthStore(),
          useMarketStore.getState().initialize(),
        ]);
      } catch (e) {
        console.warn('Error initializing app:', e);
      } finally {
        setAppIsReady(true);
      }
    }

    prepare();
  }, []);

  if (!appIsReady || isLoading || !marketLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.navy} />
      </View>
    );
  }

  // Triagem em 3 estados:
  //  - Não autenticado → AuthStack (login)
  //  - Autenticado mas sem perfil completo (terms_accepted_at null) → OnboardingStack
  //  - Autenticado com perfil → MainStack (app normal)
  // Uso `termsAcceptedAt` como prova de perfil porque createUserProfile só corre
  // depois de o utilizador aceitar T&C — antes disso a linha em public.users não existe.
  let inner: React.ReactNode;
  if (!isAuthenticated || !config) {
    inner = <AuthStack />;
  } else if (!user?.termsAcceptedAt) {
    inner = <OnboardingStack />;
  } else {
    inner = (
      <>
        <MainStack />
        <ReceivedSosHost />
      </>
    );
  }
  return <NavigationContainer>{inner}</NavigationContainer>;
}

/**
 * MainStack — envolve as tabs e expõe screens modais (P8: EmergencyContact).
 */
function MainStack() {
  const { t } = useT('ride');
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ headerShown: true, title: t('screens:nav.profile') }}
      />
      <Stack.Screen
        name="ContactRequests"
        component={ContactRequestsScreen}
        options={{ headerShown: true, title: t('contact_requests_title') }}
      />
      <Stack.Screen
        name="EmergencyContact"
        component={EmergencyContactScreen}
        options={{ headerShown: true, title: t('screens:nav.emergency_contact'), presentation: 'modal' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: true, title: t('screens:nav.settings') }}
      />
      <Stack.Screen
        name="Admin"
        component={AdminScreen}
        options={{ headerShown: true, title: 'Painel Admin' }}
      />
      <Stack.Screen
        name="AdminContent"
        component={AdminContentScreen}
        options={{ headerShown: true, title: 'Textos da app' }}
      />
    </Stack.Navigator>
  );
}

export default RootNavigator;
