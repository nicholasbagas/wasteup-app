/**
 * Animasi perayaan (konfeti, sinar berputar, denyut cahaya, kado melayang, angka menghitung naik).
 * Semuanya HANYA tampilan: dipicu setelah server mengonfirmasi, tidak menulis data apa pun.
 * Memakai Animated + native driver (transform/opacity) agar ringan di HP kelas menengah.
 */
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useIsFocused } from 'expo-router';
import { Text } from '@/components/AppText';
import { useGradId } from '@/components/Brand';
import { colors } from '@/theme';

const PALETTE = ['#2FB866', '#5FD394', '#E8B43A', '#F5CC5C', '#FFFFFF', '#9BE0B8'];

/** Pengguna yang mematikan animasi di pengaturan HP tidak diberi gerakan berlebih. */
function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => sub?.remove?.();
  }, []);
  return reduced;
}

/** Hujan konfeti dari atas layar. `bursts` = berapa gelombang. */
export function Confetti({ count = 40, bursts = 2, height }: { count?: number; bursts?: number; height?: number }) {
  const { width, height: winH } = useWindowDimensions();
  const H = height ?? winH;
  const W = Math.min(width, 440);
  const reduced = useReducedMotion();
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x: Math.random() * W,
    drift: (Math.random() - 0.5) * 120,
    delay: (i % Math.ceil(count / bursts)) * 45 + Math.floor(i / Math.ceil(count / bursts)) * 900,
    dur: 2200 + Math.random() * 1400,
    spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
    w: 6 + Math.random() * 6, h: 3 + Math.random() * 5,
    color: PALETTE[i % PALETTE.length],
    round: Math.random() > 0.7,
    v: new Animated.Value(0),
  })), [count, bursts, W]);
  useEffect(() => {
    if (reduced) return;
    const anims = pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: p.dur, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: true }));
    Animated.parallel(anims).start();
    return () => anims.forEach((a) => a.stop());
  }, [pieces, reduced]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x, top: -20, width: p.w, height: p.round ? p.w : p.h, borderRadius: p.round ? p.w / 2 : 1.5, backgroundColor: p.color,
          opacity: p.v.interpolate({ inputRange: [0, 0.05, 0.85, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, H + 40] }) },
            { translateX: p.v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.drift, p.drift * 0.4] }) },
            { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

/**
 * Animasi hiasan (sinar, denyut, kelip, melayang) hanya berjalan sebentar (±12 detik) lalu berhenti,
 * dan berhenti saat layar tidak sedang dilihat. Animasi tanpa akhir menguras baterai dan membuat
 * alat uji otomatis (uiautomator) tidak pernah "idle".
 */
const AMBIENT_MS = 12000;
const ambient = (cycleMs: number) => ({ iterations: Math.max(1, Math.round(AMBIENT_MS / cycleMs)) });
function useStill() {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  return { reduced, still: reduced || !focused };
}

/** Sinar matahari keemasan yang berputar pelan di belakang ikon. */
export function Rays({ size = 260, color = colors.gold, opacity = 0.22 }: { size?: number; color?: string; opacity?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  const { still } = useStill();
  useEffect(() => {
    if (still) return;
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 16000, easing: Easing.linear, useNativeDriver: true }), ambient(16000));
    loop.start();
    return () => loop.stop();
  }, [still]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rays = 14;
  const gid_rayFade = useGradId('ray');
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, transform: [{ rotate }] }} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs>
          <RadialGradient id={gid_rayFade} cx="50%" cy="50%" r="50%">
            <Stop offset="0.15" stopColor={color} stopOpacity={opacity * 2} />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <G>
          {Array.from({ length: rays }, (_, i) => (
            <Path key={i} d="M100 100 L94 0 L106 0 Z" fill={`url(#${gid_rayFade})`} transform={`rotate(${(360 / rays) * i} 100 100)`} />
          ))}
        </G>
      </Svg>
    </Animated.View>
  );
}

/** Cincin cahaya yang berdenyut keluar. */
export function GlowPulse({ size = 140, color = colors.primary }: { size?: number; color?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  const { still } = useStill();
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }), ambient(1600));
    loop.start();
    return () => loop.stop();
  }, [still]);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: color,
      opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
      transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) }],
    }} />
  );
}

/** Bintang kecil berkelip di sekitar ilustrasi. */
export function Sparkles({ size = 220 }: { size?: number }) {
  const spots = useMemo(() => [[0.1, 0.2], [0.85, 0.15], [0.05, 0.7], [0.9, 0.65], [0.5, 0.02], [0.72, 0.9], [0.25, 0.92]], []);
  const vals = useRef(spots.map(() => new Animated.Value(0))).current;
  const { reduced, still } = useStill();
  useEffect(() => {
    if (still) return;
    const loops = vals.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 220),
      Animated.timing(v, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 700, useNativeDriver: true }),
      Animated.delay(600),
    ]), ambient(1800 + i * 220)));
    // Setelah selesai, bintang tetap tampil diam (tidak hilang).
    loops.forEach((l, i) => l.start(({ finished }) => { if (finished) vals[i].setValue(0.8); }));
    return () => loops.forEach((l) => l.stop());
  }, [still]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size }} importantForAccessibility="no-hide-descendants">
      {spots.map(([x, y], i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: x * size - 8, top: y * size - 8, opacity: reduced ? 0.7 : vals[i], transform: [{ scale: reduced ? 1 : vals[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.1] }) }] }}>
          <Ionicons name="sparkles" size={i % 2 ? 14 : 18} color={i % 3 === 0 ? colors.white : colors.goldLight} />
        </Animated.View>
      ))}
    </View>
  );
}

/** Membungkus anak dengan gerakan naik-turun pelan. */
export function Floating({ children, distance = 8, duration = 1800 }: { children: React.ReactNode; distance?: number; duration?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const { still } = useStill();
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]), ambient(duration * 2));
    loop.start();
    return () => loop.stop();
  }, [still]);
  return <Animated.View style={{ transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) }] }}>{children}</Animated.View>;
}

/** Muncul dengan efek "pop" (membesar memantul). */
export function PopIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.sequence([Animated.delay(delay), Animated.spring(a, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true })]);
    anim.start();
    return () => anim.stop();
  }, []);
  return <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>{children}</Animated.View>;
}

/** Angka yang menghitung naik dari 0 ke `to`. */
export function CountUp({ to, prefix = '', suffix = '', duration = 1100, delay = 250, style }: { to: number; prefix?: string; suffix?: string; duration?: number; delay?: number; style?: StyleProp<TextStyle> }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf: any; let start: number | null = null; let t0: any;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    t0 = setTimeout(() => { raf = requestAnimationFrame(step); }, delay);
    return () => { clearTimeout(t0); cancelAnimationFrame(raf); };
  }, [to]);
  return <Text style={style} accessibilityLabel={`${prefix}${to}${suffix}`}>{prefix}{n.toLocaleString('id-ID')}{suffix}</Text>;
}

/** Kado hijau berpita emas (ilustrasi SVG). */
export function GiftBox({ size = 150 }: { size?: number }) {
  const gid_gbBox = useGradId('gbB'); const gid_gbLid = useGradId('gbL'); const gid_gbRib = useGradId('gbR');
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160" importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={gid_gbBox} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#45D283" /><Stop offset="1" stopColor="#13703F" /></LinearGradient>
        <LinearGradient id={gid_gbLid} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#5BE095" /><Stop offset="1" stopColor="#1E8E4E" /></LinearGradient>
        <LinearGradient id={gid_gbRib} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFE08A" /><Stop offset="1" stopColor="#C9962A" /></LinearGradient>
      </Defs>
      <Rect x="28" y="68" width="104" height="80" rx="8" fill={`url(#${gid_gbBox})`} />
      <Rect x="28" y="68" width="104" height="14" fill="#000" opacity="0.12" />
      <Rect x="20" y="48" width="120" height="28" rx="7" fill={`url(#${gid_gbLid})`} />
      <Rect x="70" y="48" width="20" height="100" fill={`url(#${gid_gbRib})`} />
      <Path d="M80 48 C 56 12, 20 22, 40 44 C 48 52, 70 50, 80 48 Z" fill={`url(#${gid_gbRib})`} />
      <Path d="M80 48 C 104 12, 140 22, 120 44 C 112 52, 90 50, 80 48 Z" fill={`url(#${gid_gbRib})`} />
      <Circle cx="80" cy="46" r="9" fill="#FFE08A" />
      <Rect x="34" y="88" width="10" height="50" rx="5" fill="#fff" opacity="0.15" />
    </Svg>
  );
}

/** Lingkaran centang hijau. */
export function CheckBadge({ size = 104 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: 'rgba(47,184,102,0.35)' }}>
      <Ionicons name="checkmark" size={size * 0.6} color={colors.white} />
    </View>
  );
}
