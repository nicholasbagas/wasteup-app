import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { installWebAlert, WebDialogHost } from '@/components/WebDialog';
import { UI_PREVIEW } from '@/lib/config';
import { useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
installWebAlert();

export default function RootLayout() {
  const { ready, session, init } = useAuth();
  const subscribe = useWallet((s) => s.subscribe);
  const load = useWallet((s) => s.load);

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  const fontsReady = fontsLoaded || !!fontError; // bila font gagal dimuat, aplikasi tetap jalan dengan font sistem

  useEffect(() => { init(); }, []);
  useEffect(() => { if (ready && fontsReady) SplashScreen.hideAsync().catch(() => {}); }, [ready, fontsReady]);
  // Saldo realtime selama pengguna masuk.
  useEffect(() => {
    if (!session) return;
    load();
    return subscribe(session.user.id);
  }, [session?.user.id]);

  const signedIn = !!session;
  if (!fontsReady) return null;
  return (
    <SafeAreaProvider>
      <WebFrame>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="welcome" options={{ animation: "fade" }} />
        <Stack.Screen name="how-it-works" />
        <Stack.Screen name="guide" />
        <Stack.Screen name="about" />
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
          <Stack.Screen name="points" />
          <Stack.Screen name="redeem/[provider]" />
          <Stack.Screen name="redemption/[id]" />
          <Stack.Screen name="redemptions" />
          <Stack.Screen name="machines" />
          <Stack.Screen name="machine/[id]" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="leaderboard" />
          <Stack.Screen name="help" />
          <Stack.Screen name="admin" />
        </Stack.Protected>
        <Stack.Screen name="+not-found" />
      </Stack>
      <WebDialogHost />
      </WebFrame>
    </SafeAreaProvider>
  );
}

/** Di web: aplikasi ditampilkan dalam bingkai selebar HP + pita "Pratinjau UI". Di Android tidak mengubah apa pun. */
function WebFrame({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <NativeFrame>{children}</NativeFrame>;
  return (
    <View style={{ flex: 1, backgroundColor: "#020A06", alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 440, backgroundColor: colors.bg, overflow: 'hidden' }}>
        {UI_PREVIEW ? (
          <View style={{ backgroundColor: '#F2C14E', paddingVertical: 5, paddingHorizontal: 12 }} accessibilityRole="text">
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#3A2A00', textAlign: 'center' }}>PRATINJAU UI · data contoh, bukan transaksi nyata</Text>
          </View>
        ) : null}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

/** Di Android: hanya pada build Pratinjau UI, pita kuning di bawah status bar agar data contoh tidak tertukar dengan data asli. */
function NativeFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  if (!UI_PREVIEW) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ backgroundColor: '#F2C14E', paddingTop: insets.top + 3, paddingBottom: 4, paddingHorizontal: 12 }}>
        <Text style={{ fontSize: 11, fontWeight: '800', color: '#3A2A00', textAlign: 'center' }}>PRATINJAU UI · data contoh, bukan transaksi nyata</Text>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
