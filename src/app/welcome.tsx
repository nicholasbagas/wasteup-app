import { router } from 'expo-router';
import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { Gradient, PillButton, useGradId } from '@/components/Brand';
import { LogoDark } from '@/components/Logo';
import { usePrefs } from '@/store/prefs';
import { colors, gradients, space } from '@/theme';

/** Layar sambutan (sebelum login): logo, slogan, siluet kota, "Mulai Sekarang" dan "Masuk". */
export default function Welcome() {
  const onboardingDone = usePrefs((s) => s.onboardingDone);
  const { height } = useWindowDimensions();
  return (
    <Gradient stops={gradients.screen} vertical style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: space.xl }}>
          <LogoDark size={Math.min(130, height * 0.16)} />
        </View>
        <CitySkyline />
        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl, paddingTop: space.lg, backgroundColor: colors.bgDeep }}>
          <PillButton title="Mulai Sekarang" tone="gold" trailing={false} height={56}
            onPress={() => router.push(onboardingDone ? '/register' : '/onboarding')} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={{ alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: space.sm }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>Masuk</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Gradient>
  );
}

/** Siluet kota + gelombang hijau-emas (dekoratif). */
function CitySkyline() {
  // Gedung: [x, lebar, tinggi] dalam koordinat 0..400 × 0..220.
  const b: [number, number, number][] = [
    [8, 26, 70], [36, 20, 95], [58, 30, 60], [92, 18, 120], [112, 34, 150], [150, 22, 105], [175, 28, 170],
    [206, 20, 130], [228, 36, 185], [268, 24, 110], [294, 30, 140], [328, 20, 90], [350, 34, 125], [386, 14, 70],
  ];
  const gid_wSky = useGradId('ws'); const gid_wBld = useGradId('wb'); const gid_wWave = useGradId('ww');
  return (
    <View style={{ width: '100%', aspectRatio: 400 / 220 }} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id={gid_wSky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0F3A24" stopOpacity="0" />
            <Stop offset="1" stopColor="#1A5A37" stopOpacity="0.9" />
          </LinearGradient>
          <LinearGradient id={gid_wBld} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0E2C1D" />
            <Stop offset="1" stopColor="#081C12" />
          </LinearGradient>
          <LinearGradient id={gid_wWave} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#2FB866" />
            <Stop offset="0.6" stopColor="#9BC94A" />
            <Stop offset="1" stopColor="#E8B43A" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="220" fill={`url(#${gid_wSky})`} />
        <Path d="M0 120 C 90 60, 220 150, 400 40 L 400 90 C 240 170, 110 100, 0 160 Z" fill={`url(#${gid_wWave})`} opacity="0.35" />
        {b.map(([x, w, h], i) => (
          <React.Fragment key={i}>
            <Rect x={x} y={220 - h} width={w} height={h} fill={`url(#${gid_wBld})`} />
            {Array.from({ length: Math.floor(h / 18) }, (_, k) => (
              <Rect key={k} x={x + 5} y={220 - h + 8 + k * 18} width={w - 10} height={3} fill="#2FB866" opacity={0.18} />
            ))}
          </React.Fragment>
        ))}
        <Path d="M0 200 C 120 170, 250 215, 400 180 L 400 220 L 0 220 Z" fill="#04120B" />
        <Path d="M0 196 C 120 166, 250 211, 400 176" stroke={`url(#${gid_wWave})`} strokeWidth="2.5" fill="none" opacity="0.9" />
      </Svg>
    </View>
  );
}
