import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Animated, View } from 'react-native';
import { Text } from '@/components/AppText';
import { LogoFull } from '@/components/Logo';
import { useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { colors } from '@/theme';

/** Splash: logo, nama, slogan + animasi daur ulang (panah berputar). */
export default function Splash() {
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const onboardingDone = usePrefs((s) => s.onboardingDone);
  // Reaktif: sebelumnya hasHydrated() dibaca sekali saat render sehingga layar bisa tertahan sampai cadangan 3 dtk.
  const [hydrated, setHydrated] = useState(usePrefs.persist.hasHydrated());
  useEffect(() => usePrefs.persist.onFinishHydration(() => setHydrated(true)), []);
  // Cadangan bila penyimpanan lokal tidak tersedia (mis. browser yang memblokir localStorage).
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => { const t = setTimeout(() => setTimeUp(true), 2500); return () => clearTimeout(t); }, []);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 350, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (!ready || (!hydrated && !timeUp)) return;
    const t = setTimeout(() => {
      if (!onboardingDone) router.replace('/onboarding');
      else if (session) router.replace('/home');
      else router.replace('/login');
    }, 700);
    return () => clearTimeout(t);
  }, [ready, hydrated, timeUp, session, onboardingDone]);

  // Logo muncul sedikit membesar (sama dengan splash native yang berlatar putih, jadi transisinya mulus).
  const scale = fade.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  return (
    <View style={{ flex: 1, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
      <StatusBar style="dark" />
      <Animated.View style={{ opacity: fade, alignItems: 'center', transform: [{ scale }] }}>
        <LogoFull width={240} />
        <Text style={{ color: colors.primary, fontSize: 16, marginTop: 14, fontWeight: '700' }}>Your Waste, Your Value.</Text>
      </Animated.View>
    </View>
  );
}
