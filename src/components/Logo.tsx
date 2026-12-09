import React from 'react';
import { Image, View, type ImageStyle, type StyleProp } from 'react-native';
import { Text } from '@/components/AppText';
import { colors } from '@/theme';

/** Logo resmi WasteUp (panah daur ulang + koin, dan tulisan "WasteUp"). Rasio dari berkas asli. */
const FULL = require('../../assets/logo-full.png');
const MARK = require('../../assets/logo-mark.png');
const FULL_RATIO = 613 / 775;
const MARK_RATIO = 419 / 428;

export function LogoFull({ width = 200, style }: { width?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={FULL} accessibilityLabel="Logo WasteUp" resizeMode="contain" style={[{ width, height: width * FULL_RATIO }, style]} />;
}

export function LogoMark({ size = 36, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={MARK} accessibilityLabel="Logo WasteUp" resizeMode="contain" style={[{ width: size, height: size * MARK_RATIO }, style]} />;
}

/** Versi tema gelap: simbol logo + tulisan "Waste" putih dan "Up" emas (seperti mockup). */
export function LogoDark({ size = 120, tagline = true }: { size?: number; tagline?: boolean }) {
  const fs = Math.round(size * 0.42);
  return (
    <View style={{ alignItems: 'center' }} accessible accessibilityLabel="WasteUp. Your Waste, Your Value.">
      <LogoMark size={size} />
      <Text style={{ fontSize: fs, fontWeight: '800', color: colors.white, marginTop: size * 0.08, letterSpacing: -0.5 }}>
        Waste<Text style={{ fontSize: fs, fontWeight: '800', color: colors.gold }}>Up</Text>
      </Text>
      {tagline ? (
        <Text style={{ fontSize: Math.max(14, fs * 0.36), color: colors.text, marginTop: 2 }}>
          Your Waste, Your <Text style={{ fontSize: Math.max(14, fs * 0.36), color: colors.gold, fontWeight: '700' }}>Value.</Text>
        </Text>
      ) : null}
    </View>
  );
}
