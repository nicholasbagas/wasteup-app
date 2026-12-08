import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { ready, session, init } = useAuth();
  const subscribe = useWallet((s) => s.subscribe);
  const load = useWallet((s) => s.load);

  useEffect(() => { init(); }, []);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  // Saldo realtime selama pengguna masuk.
  useEffect(() => {
    if (!session) return;
    load();
    return subscribe(session.user.id);
  }, [session?.user.id]);

  const signedIn = !!session;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="how-it-works" />
        <Stack.Screen name="demo" />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="register" />
          <Stack.Screen name="forgot" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="scanner" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="session/[id]" options={{ gestureEnabled: false }} />
          <Stack.Screen name="claim-result" />
          <Stack.Screen name="transaction/[id]" />
          <Stack.Screen name="machines" />
          <Stack.Screen name="machine/[id]" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          <Stack.Screen name="admin" />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}
