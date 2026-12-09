import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';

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
