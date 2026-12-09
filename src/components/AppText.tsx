/**
 * Text aplikasi: memakai Plus Jakarta Sans sesuai identitas visual WasteUp.
 * Android tidak bisa menebalkan font kustom dari fontWeight, jadi ketebalan dipetakan ke berkas font yang tepat.
 */
import React from 'react';
import { StyleSheet, Text as RNText } from 'react-native';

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

/** React 19: `ref` ikut di props, jadi cukup diteruskan. */
export function Text(props: React.ComponentProps<typeof RNText>) {
  const flat = StyleSheet.flatten(props.style) ?? {};
  if (flat.fontFamily) return <RNText {...props} />;
  return <RNText {...props} style={[props.style, { fontFamily: fontFor(flat.fontWeight as any), fontWeight: 'normal' }]} />;
}
