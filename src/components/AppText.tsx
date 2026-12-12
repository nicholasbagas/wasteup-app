/**
 * Text aplikasi: memakai Plus Jakarta Sans sesuai identitas visual WasteUp.
 * Android tidak bisa menebalkan font kustom dari fontWeight, jadi ketebalan dipetakan ke berkas font yang tepat.
 */
import React from 'react';
import { Platform, StyleSheet, Text as RNText } from 'react-native';

export const FONT = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

const BY_WEIGHT: Record<string, string> = {
  '100': FONT.regular, '200': FONT.regular, '300': FONT.regular, '400': FONT.regular, normal: FONT.regular,
  '500': FONT.medium, '600': FONT.semibold, '700': FONT.bold, bold: FONT.bold, '800': FONT.extrabold, '900': FONT.extrabold,
};

export function fontFor(weight?: string | number | null) {
  return BY_WEIGHT[String(weight ?? '400')] ?? FONT.regular;
}

/**
 * Khusus pratinjau web: `?fs=1.3` meniru ukuran huruf besar Android (font_scale) untuk memeriksa tata letak.
 * Di Android/iOS tidak berpengaruh; di sana skala huruf sistem dipakai otomatis (allowFontScaling tetap aktif).
 */
const WEB_FS = Platform.OS === 'web' && typeof location !== 'undefined'
  ? Math.min(2, Math.max(1, Number(new URLSearchParams(location.search).get('fs')) || 1)) : 1;

/** React 19: `ref` ikut di props, jadi cukup diteruskan. */
export function Text(props: React.ComponentProps<typeof RNText>) {
  const flat = StyleSheet.flatten(props.style) ?? {};
  // Sama seperti Android: maxFontSizeMultiplier membatasi pembesaran huruf untuk teks itu.
  const fs = props.maxFontSizeMultiplier ? Math.min(WEB_FS, props.maxFontSizeMultiplier) : WEB_FS;
  const scaled = fs !== 1 ? {
    fontSize: (flat.fontSize ?? 14) * fs, ...(flat.lineHeight ? { lineHeight: flat.lineHeight * fs } : null),
  } : null;
  if (flat.fontFamily) return <RNText {...props} style={scaled ? [props.style, scaled] : props.style} />;
  return <RNText {...props} style={[props.style, { fontFamily: fontFor(flat.fontWeight as any), fontWeight: 'normal' }, scaled]} />;
}
