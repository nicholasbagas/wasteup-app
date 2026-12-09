import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Animated, View } from 'react-native';
import { Gradient } from '@/components/Brand';
import { LogoDark } from '@/components/Logo';
import { useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { gradients } from '@/theme';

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
      if (session) router.replace('/home');
      else router.replace('/welcome');
    }, 700);
    return () => clearTimeout(t);
  }, [ready, hydrated, timeUp, session, onboardingDone]);

  // Logo muncul sedikit membesar.
  const scale = fade.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  return (
    <Gradient stops={gradients.screen} vertical style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <StatusBar style="light" />
      <Animated.View style={{ opacity: fade, alignItems: 'center', transform: [{ scale }] }}>
        <LogoDark size={130} />
      </Animated.View>
    </Gradient>
  );
}
