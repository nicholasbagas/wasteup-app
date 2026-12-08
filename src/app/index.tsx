import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { MiniBin } from '@/components/BinIllustration';
import { useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { colors } from '@/theme';

/** Splash: logo, nama, slogan + animasi daur ulang (panah berputar). */
export default function Splash() {
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const onboardingDone = usePrefs((s) => s.onboardingDone);
  const hydrated = usePrefs.persist.hasHydrated();
  const spin = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true })).start();
  }, []);

  useEffect(() => {
    if (!ready || !hydrated) return;
    const t = setTimeout(() => {
      if (!onboardingDone) router.replace('/onboarding');
      else if (session) router.replace('/home');
      else router.replace('/login');
    }, 1400);
    return () => clearTimeout(t);
  }, [ready, hydrated, session, onboardingDone]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View style={{ flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ opacity: fade, alignItems: 'center' }}>
        <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
          <MiniBin size={76} />
          <Animated.Text style={{ position: 'absolute', fontSize: 120, color: colors.secondary, opacity: 0.25, transform: [{ rotate }] }}>♻</Animated.Text>
        </View>
        <Text style={{ color: colors.white, fontSize: 36, fontWeight: '900', marginTop: 24, letterSpacing: 0.5 }}>WasteUp</Text>
        <Text style={{ color: '#CDEEDD', fontSize: 16, marginTop: 6, fontStyle: 'italic' }}>Your Waste, Your Value.</Text>
      </Animated.View>
    </View>
  );
}
