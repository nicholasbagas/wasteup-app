import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { Bottle, PillButton } from '@/components/Brand';
import { colors, radius, space } from '@/theme';

/** Konfeti statis (dekoratif). Posisi tetap supaya tidak berubah tiap render. */
const BITS: [number, number, number, string][] = [
  [30, 40, 20, '#2FB866'], [70, 18, -30, '#E8B43A'], [120, 50, 45, '#2FB866'], [250, 20, 15, '#E8B43A'], [300, 48, -20, '#2FB866'],
  [330, 90, 60, '#E8B43A'], [20, 120, -45, '#E8B43A'], [60, 170, 30, '#2FB866'], [310, 160, -10, '#2FB866'], [280, 120, 40, '#E8B43A'],
  [95, 110, 70, '#5FD394'], [200, 8, -60, '#5FD394'],
];

/**
 * Layar hasil berhasil (seperti mockup "Setoran Berhasil!").
 * Dipakai HANYA setelah server mengonfirmasi poin (ringkasan sesi selesai, hasil klaim).
 */
export function SuccessHero({ title, points, detailTitle, detailText, primary, onPrimary, onHome, note }: {
  title: string; points: number | null; detailTitle: string; detailText: string;
  primary: string; onPrimary: () => void; onHome: () => void; note?: string;
}) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start(); }, []);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: '100%', height: 200, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width="100%" height="200" viewBox="0 0 360 200" style={{ position: 'absolute' }} importantForAccessibility="no-hide-descendants">
          {BITS.map(([x, y, r, c], i) => <Rect key={i} x={x} y={y} width="9" height="4" rx="1" fill={c} transform={`rotate(${r} ${x} ${y})`} />)}
        </Svg>
        <Animated.View style={{ transform: [{ scale: pop }], width: 104, height: 104, borderRadius: 52, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: 'rgba(47,184,102,0.35)' }}>
          <Ionicons name="checkmark" size={62} color={colors.white} />
        </Animated.View>
      </View>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">{title}</Text>
      {points != null ? <Text style={{ color: colors.gold, fontSize: 40, fontWeight: '800', marginTop: 4 }}>+{points} Poin</Text> : null}
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg, marginTop: space.xl }}>
        <View style={{ width: 52, alignItems: 'center' }}><Bottle height={56} /></View>
        <View style={{ marginLeft: space.md, flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{detailTitle}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 14, marginTop: 2 }}>{detailText}</Text>
        </View>
      </View>
      {note ? <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: space.md }}>{note}</Text> : null}
      <PillButton title={primary} tone="gold" trailing={false} onPress={onPrimary} style={{ alignSelf: 'stretch', marginTop: space.xl }} height={56} />
      <Pressable onPress={onHome} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', marginTop: space.sm }}>
        <Text style={{ color: colors.gold, fontWeight: '600', textDecorationLine: 'underline' }}>Kembali ke Beranda</Text>
      </Pressable>
    </View>
  );
}
