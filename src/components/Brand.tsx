/**
 * Elemen visual tema gelap WasteUp: gradien, koin emas, ikon botol, tombol pill.
 * Gradien digambar dengan react-native-svg (sudah terpasang), jadi tidak perlu modul native baru.
 */
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { colors, gradients, radius } from '@/theme';
import type { IconName } from '@/components/ui';

let gid = 0;
/** Id unik per komponen untuk gradien SVG (di web, id ganda antar layar membuat gradien hilang). */
export function useGradId(prefix: string) {
  const ref = React.useRef<string | null>(null);
  if (!ref.current) ref.current = `${prefix}${++gid}`;
  return ref.current;
}

/** Latar gradien di belakang children. `vertical` = atas→bawah, default diagonal. */
export function Gradient({ stops, style, children, vertical, borderRadius }: {
  stops: readonly string[]; style?: StyleProp<ViewStyle>; children?: React.ReactNode; vertical?: boolean; borderRadius?: number;
}) {
  const id = useGradId('g');
  const r = borderRadius ?? (StyleSheet.flatten(style)?.borderRadius as number | undefined) ?? 0;
  // Ukuran SVG diisi dalam piksel dari onLayout. Dengan width="100%" saja, Android kadang
  // menggambar gradien dengan ukuran awal yang lebih kecil sehingga muncul strip gelap di kanan.
  const [size, setSize] = React.useState<{ w: number; h: number } | null>(null);
  const first = stops[0] ?? 'transparent';
  return (
    <View
      style={[{ overflow: 'hidden', borderRadius: r, backgroundColor: first }, style]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (!size || Math.abs(size.w - w) > 0.5 || Math.abs(size.h - h) > 0.5) setSize({ w, h });
      }}
    >
      {size ? (
        <Svg style={StyleSheet.absoluteFill} width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2="1">
              {stops.map((c, i) => <Stop key={i} offset={stops.length === 1 ? 0 : i / (stops.length - 1)} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

/** Daun/gelombang dekoratif samar di pojok kartu (tidak membawa informasi). */
export function LeafGlow({ size = 160, color = colors.primary, opacity = 0.18, style }: { size?: number; color?: string; opacity?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d="M10 90 C 10 40, 45 8, 95 6 C 92 55, 60 90, 10 90 Z" fill={color} opacity={opacity} />
        <Path d="M14 86 C 40 60, 60 40, 88 12" stroke={color} strokeWidth="1.5" opacity={opacity * 1.6} fill="none" />
      </Svg>
    </View>
  );
}

/** Koin emas bulat dengan ikon di tengah (saldo poin). */
export function GoldCoin({ size = 56, icon = 'arrow-up', stack }: { size?: number; icon?: IconName; stack?: boolean }) {
  const id = useGradId('c');
  if (stack) {
    // Tumpukan koin (Point Wallet).
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100" importantForAccessibility="no-hide-descendants">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.goldLight} /><Stop offset="1" stopColor={colors.goldDark} />
          </LinearGradient>
        </Defs>
        {[78, 64, 50].map((y) => (
          <React.Fragment key={y}>
            <Rect x="14" y={y - 10} width="64" height="14" rx="7" fill={colors.goldDark} />
            <Rect x="14" y={y - 14} width="64" height="14" rx="7" fill={`url(#${id})`} />
          </React.Fragment>
        ))}
        <Circle cx="66" cy="30" r="22" fill={colors.goldDark} />
        <Circle cx="66" cy="27" r="22" fill={`url(#${id})`} />
        <Circle cx="66" cy="27" r="15" fill="none" stroke={colors.goldDark} strokeWidth="2" opacity="0.6" />
      </Svg>
    );
  }
  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={id} cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#FFE08A" /><Stop offset="0.6" stopColor={colors.gold} /><Stop offset="1" stopColor={colors.goldDark} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="48" fill={colors.goldDark} />
        <Circle cx="50" cy="48" r="46" fill={`url(#${id})`} />
        <Circle cx="50" cy="48" r="36" fill="none" stroke="#FFF1C2" strokeWidth="2" opacity="0.5" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name={icon} size={size * 0.46} color={colors.onGold} style={icon === 'arrow-up' ? { transform: [{ rotate: '45deg' }] } : undefined} />
      </View>
    </View>
  );
}

/** Ikon botol plastik dalam lingkaran (baris transaksi). */
export function BottleBadge({ size = 44, tone = 'green' }: { size?: number; tone?: 'green' | 'gray' | 'red' | 'yellow' }) {
  const ring = { green: colors.mint, gray: colors.cardHi, red: colors.dangerBg, yellow: colors.warningBg }[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: ring, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
      <Bottle height={size * 0.68} />
    </View>
  );
}

export function Bottle({ height = 30 }: { height?: number }) {
  const id = useGradId('b');
  return (
    <Svg width={height * 0.45} height={height} viewBox="0 0 18 40">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#5DB6F0" /><Stop offset="0.5" stopColor="#B9E3FF" /><Stop offset="1" stopColor="#3C93D6" />
        </LinearGradient>
      </Defs>
      <Rect x="6" y="0" width="6" height="4" rx="1" fill="#2E7FCC" />
      <Path d="M6 4 h6 v3 c0 2 5 4 5 9 v20 c0 2 -1 4 -3 4 h-10 c-2 0 -3 -2 -3 -4 v-20 c0 -5 5 -7 5 -9 z" fill={`url(#${id})`} />
      <Rect x="1" y="18" width="16" height="8" fill="#2E7FCC" opacity="0.55" />
    </Svg>
  );
}

/** Tombol pill besar: hijau gradien (aksi Scan) atau emas (aksi utama lain). */
export function PillButton({ title, subtitle, onPress, tone = 'green', icon, trailing = true, loading, disabled, style, accessibilityLabel, height = 60 }: {
  title: string; subtitle?: string; onPress: () => void; tone?: 'green' | 'gold' | 'outline'; icon?: IconName; trailing?: boolean;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string; height?: number;
}) {
  const fg = tone === 'gold' ? colors.onGold : tone === 'outline' ? colors.text : colors.white;
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: height, paddingHorizontal: 22 }}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={height > 56 ? 26 : 20} color={fg} style={{ marginRight: 12 }} /> : null}
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: fg, fontWeight: '700', fontSize: height > 56 ? 18 : 16, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3}>{title}</Text>
            {subtitle ? <Text style={{ color: fg, opacity: 0.85, fontSize: 12 }}>{subtitle}</Text> : null}
          </View>
          {trailing && tone !== 'outline' ? <Ionicons name="arrow-forward" size={20} color={fg} style={{ marginLeft: 'auto', paddingLeft: 12 }} /> : null}
        </>
      )}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [{ borderRadius: radius.pill }, (disabled || loading) && { opacity: 0.55 }, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }, style]}
    >
      {tone === 'outline' ? (
        <View style={{ borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.borderHi, backgroundColor: colors.cardHi }}>{inner}</View>
      ) : (
        <Gradient stops={tone === 'gold' ? gradients.gold : gradients.cta} borderRadius={radius.pill}>{inner}</Gradient>
      )}
    </Pressable>
  );
}

/** Tombol kecil bergaris (mis. "Lihat Detail →"). */
export function OutlineChip({ label, onPress, icon = 'arrow-forward' }: { label: string; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.borderHi, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 36 }, pressed && { backgroundColor: colors.mint }]}>
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
      <Ionicons name={icon} size={15} color={colors.text} style={{ marginLeft: 6 }} />
    </Pressable>
  );
}

/** Badge status hijau/emas/merah/abu, dengan teks (bukan warna saja). */
export function StatusBadge({ label, tone = 'green' }: { label: string; tone?: 'green' | 'gold' | 'red' | 'gray' | 'blue' }) {
  const [bg, fg] = {
    green: ['#1C7A45', '#E9FFF2'], gold: [colors.goldBg, colors.goldLight], red: [colors.dangerBg, colors.danger],
    gray: [colors.cardHi, colors.textMuted], blue: [colors.infoBg, colors.info],
  }[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/** Segmented control dengan item aktif emas (Riwayat/Statistik, filter). */
export function Segmented<K extends string>({ items, value, onChange }: { items: { k: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border }} accessibilityRole="tablist">
      {items.map((it) => {
        const on = it.k === value;
        return (
          <Pressable key={it.k} onPress={() => onChange(it.k)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: 1, borderRadius: radius.pill, overflow: 'hidden', minHeight: 42 }}>
            {on ? (
              <Gradient stops={gradients.gold} borderRadius={radius.pill} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42 }}>
                <Text style={{ color: colors.onGold, fontWeight: '700', textAlign: 'center', paddingHorizontal: 6 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>{it.label}</Text>
              </Gradient>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42 }}>
                <Text style={{ color: colors.textMuted, fontWeight: '600', textAlign: 'center', paddingHorizontal: 6 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>{it.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Chip filter (Semua / Berhasil / Menunggu): aktif = garis & teks emas. */
export function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 18, minHeight: 42, justifyContent: 'center', borderRadius: radius.pill, marginRight: 8, borderWidth: 1.5,
        borderColor: on ? colors.gold : colors.border, backgroundColor: on ? colors.goldBg : colors.card }}>
      <Text style={{ color: on ? colors.goldLight : colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

/** Ikon timbangan sederhana (statistik berat). */
export function ScaleIcon({ size = 28, color = colors.secondary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" importantForAccessibility="no-hide-descendants">
      <Rect x="13" y="3" width="6" height="3" rx="1" fill={color} />
      <Rect x="6" y="6" width="20" height="3" rx="1.5" fill={color} />
      <Path d="M5 12 h22 l-2 16 h-18 z" fill={color} />
      <Circle cx="16" cy="19" r="5" fill={colors.card} />
      <Path d="M16 19 L18.5 16" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Kotak penyedia (DANA, GoPay, Shopee, ...). Memakai warna khas + nama penyedia sebagai teks,
 * BUKAN logo resmi (logo merek butuh izin pemiliknya). Bila admin mengisi image_url, gambar itu yang dipakai.
 */
export function ProviderTile({ provider, color, imageUrl, size = 'md', nominal }: { provider: string; color: string; imageUrl?: string | null; size?: 'sm' | 'md' | 'lg'; nominal?: string }) {
  const dim = { sm: { h: 52, w: 72, fs: Math.min(14, 96 / Math.max(provider.length, 1)), r: 12 }, md: { h: 104, w: '100%' as const, fs: 20, r: 16 }, lg: { h: 130, w: '100%' as const, fs: 28, r: 20 } }[size];
  return (
    // flexShrink 0: di dalam baris (mis. lembar konfirmasi) kotak tidak boleh menyusut sampai nama penyedia terpotong.
    <View style={{ width: dim.w, height: dim.h, borderRadius: dim.r, overflow: 'hidden', flexShrink: 0, alignSelf: size === 'sm' ? 'center' : 'stretch' }} accessibilityLabel={provider}>
      <Gradient stops={[color, shade(color, -0.28)]} style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: size === 'sm' ? 6 : 10, paddingVertical: 6 }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -18, top: -18, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} resizeMode="contain" style={{ width: '80%', height: '70%' }} />
        ) : (
          <Text style={{ color: '#fff', fontSize: dim.fs, fontWeight: '800', letterSpacing: size === 'sm' ? 0 : 0.3, textAlign: 'center', alignSelf: 'stretch' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2}>{provider}</Text>
        )}
        {nominal && size !== 'sm' ? <Text style={{ color: '#fff', opacity: 0.9, fontSize: 13, fontWeight: '700', marginTop: 2 }}>{nominal}</Text> : null}
      </Gradient>
    </View>
  );
}

/** Menggelapkan (negatif) / menerangkan (positif) warna hex. */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
