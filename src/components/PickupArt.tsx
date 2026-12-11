import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useGradId } from '@/components/Brand';

/**
 * Ilustrasi Waste Pickup (SVG murni, tanpa gambar) dengan animasi pembuka:
 * truk masuk dari kanan (roda berputar, bodi sedikit mengayun saat berhenti), lalu petugas berjalan masuk.
 * Dimainkan sekali saat layar pertama dibuka. Bila "Kurangi gerakan" aktif di HP, langsung tampil diam.
 * Hanya memakai Animated bawaan React Native (transform/opacity, native driver) — tidak menambah ukuran APK.
 */
const VB_W = 340;
const VB_H = 170;
const NATIVE = Platform.OS !== 'web';

// Kotak tiap lapisan dalam koordinat viewBox 340×170.
const TRUCK = { x: 26, y: 40, w: 212, h: 108 };
const WHEELS = [66, 196];
const WHEEL_Y = 128;
const WHEEL_R = 15;
const MAN = { x: 248, y: 36, w: 52, h: 112 };
const DRIVE = 300; // jarak truk masuk (unit viewBox)

export function PickupArt({ width = 340, play = true }: { width?: number; play?: boolean }) {
  const s = width / VB_W;
  const h = VB_H * s;
  const drive = useRef(new Animated.Value(play ? 0 : 1)).current;
  const settle = useRef(new Animated.Value(0)).current;
  const walk = useRef(new Animated.Value(play ? 0 : 1)).current;
  const step = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!play) return;
    let anim: Animated.CompositeAnimation | null = null;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!alive) return;
      if (reduce) { drive.setValue(1); walk.setValue(1); return; }
      anim = Animated.parallel([
        Animated.sequence([
          Animated.timing(drive, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
          Animated.timing(settle, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
          Animated.spring(settle, { toValue: 0, friction: 4, tension: 120, useNativeDriver: NATIVE }),
        ]),
        Animated.sequence([
          Animated.delay(1150),
          Animated.parallel([
            Animated.timing(walk, { toValue: 1, duration: 950, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
            Animated.loop(Animated.sequence([
              Animated.timing(step, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
              Animated.timing(step, { toValue: 0, duration: 120, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
            ]), { iterations: 4 }),
          ]),
        ]),
      ]);
      anim.start();
    });
    return () => { alive = false; anim?.stop(); };
  }, [play]);

  const truckX = drive.interpolate({ inputRange: [0, 1], outputRange: [DRIVE * s, 0] });
  // Roda berputar sesuai jarak tempuh: sudut = jarak / jari-jari. Truk bergerak ke kiri → putar berlawanan jarum jam.
  const turn = (DRIVE / WHEEL_R) * (180 / Math.PI);
  const wheelRot = drive.interpolate({ inputRange: [0, 1], outputRange: [`${turn}deg`, '0deg'] });
  const bodyY = settle.interpolate({ inputRange: [0, 1], outputRange: [0, 2.2 * s] });
  const manX = walk.interpolate({ inputRange: [0, 1], outputRange: [70 * s, 0] });
  const manOpacity = walk.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });
  const manY = step.interpolate({ inputRange: [0, 1], outputRange: [0, -3 * s] });

  const box = (b: { x: number; y: number; w: number; h: number }) =>
    ({ position: 'absolute' as const, left: b.x * s, top: b.y * s, width: b.w * s, height: b.h * s });

  return (
    <View style={{ width, height: h, overflow: 'hidden' }} accessible accessibilityRole="image"
      accessibilityLabel="Ilustrasi truk penjemputan berisi botol plastik dan petugas WasteUp">
      <Background width={width} height={h} />

      {/* Truk: bodi (dengan muatan) + roda yang berputar */}
      <Animated.View style={[box(TRUCK), { transform: [{ translateX: truckX }] }]}>
        <Svg width={TRUCK.w * s} height={TRUCK.h * s} viewBox={`${TRUCK.x} ${TRUCK.y} ${TRUCK.w} ${TRUCK.h}`} style={{ position: 'absolute' }}>
          <Ellipse cx={140} cy={146} rx={108} ry={5} fill="#000" opacity={0.35} />
        </Svg>
        <Animated.View style={{ position: 'absolute', inset: 0, transform: [{ translateY: bodyY }] }}>
          <TruckBody width={TRUCK.w * s} height={TRUCK.h * s} />
        </Animated.View>
        {WHEELS.map((cx) => (
          <Animated.View key={cx} style={{
            position: 'absolute', left: (cx - WHEEL_R - 1 - TRUCK.x) * s, top: (WHEEL_Y - WHEEL_R - 1 - TRUCK.y) * s,
            width: (WHEEL_R + 1) * 2 * s, height: (WHEEL_R + 1) * 2 * s, transform: [{ rotate: wheelRot }],
          }}>
            <Wheel size={(WHEEL_R + 1) * 2 * s} />
          </Animated.View>
        ))}
      </Animated.View>

      {/* Petugas: berjalan masuk (geser + langkah naik-turun), bayangan ikut bergeser */}
      <Animated.View style={[box(MAN), { opacity: manOpacity, transform: [{ translateX: manX }] }]}>
        <Svg width={MAN.w * s} height={MAN.h * s} viewBox={`${MAN.x} ${MAN.y} ${MAN.w} ${MAN.h}`} style={{ position: 'absolute' }}>
          <Ellipse cx={274} cy={146} rx={24} ry={4.5} fill="#000" opacity={0.35} />
        </Svg>
        <Animated.View style={{ position: 'absolute', inset: 0, transform: [{ translateY: manY }] }}>
          <Officer width={MAN.w * s} height={MAN.h * s} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function Background({ width, height }: { width: number; height: number }) {
  const sky = useGradId('pk-sky');
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`} style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1C5A38" />
          <Stop offset="1" stopColor="#0D2619" />
        </LinearGradient>
      </Defs>
      <Rect width={VB_W} height={VB_H} fill={`url(#${sky})`} />
      <G opacity={0.18} fill="#5FD394">
        <Rect x={12} y={40} width={34} height={100} rx={4} />
        <Rect x={52} y={62} width={26} height={78} rx={4} />
        <Rect x={300} y={34} width={30} height={106} rx={4} />
      </G>
      <Path d="M322 28 c-18 2 -28 16 -26 34 c16 -2 28 -14 26 -34 z" fill="#2FB866" opacity={0.35} />
      <Rect x={0} y={140} width={VB_W} height={30} fill="#0A1F14" />
      <Rect x={0} y={140} width={VB_W} height={3} fill="#1F4631" />
      {[20, 80, 140, 200, 260, 320].map((x) => <Rect key={x} x={x} y={156} width={26} height={2.5} rx={1.2} fill="#1F4631" />)}
    </Svg>
  );
}

function BottleShape({ x, y, s = 1, r = 0, fill }: { x: number; y: number; s?: number; r?: number; fill: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Rect x={-2.6} y={-20} width={5.2} height={4} rx={1} fill="#2FB866" />
      <Path d="M-2.6 -16 h5.2 l3.4 5 v16 a3 3 0 0 1 -3 3 h-6 a3 3 0 0 1 -3 -3 v-16 z" fill={fill} stroke="#5E9FC4" strokeWidth={0.6} />
      <Rect x={-6} y={-4} width={12} height={4.5} fill="#E9F6FF" opacity={0.9} />
      <Rect x={-4.3} y={-9} width={1.4} height={12} rx={0.7} fill="#fff" opacity={0.55} />
    </G>
  );
}

function TruckBody({ width, height }: { width: number; height: number }) {
  const cab = useGradId('pk-cab');
  const bottle = useGradId('pk-bottle');
  const bf = `url(#${bottle})`;
  return (
    <Svg width={width} height={height} viewBox={`${TRUCK.x} ${TRUCK.y} ${TRUCK.w} ${TRUCK.h}`}>
      <Defs>
        <LinearGradient id={cab} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4CCB82" />
          <Stop offset="1" stopColor="#23955A" />
        </LinearGradient>
        <LinearGradient id={bottle} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#CFEAFB" />
          <Stop offset="1" stopColor="#8FC5E6" />
        </LinearGradient>
      </Defs>
      {/* Muatan botol */}
      {[118, 132, 146, 160, 174, 188, 202, 216].map((x, i) => (
        <BottleShape key={`b${x}`} x={x} y={i % 2 ? 76 : 70} s={1.05} r={i % 3 === 0 ? -8 : i % 3 === 1 ? 6 : 0} fill={bf} />
      ))}
      {[125, 153, 181, 209].map((x) => <BottleShape key={`c${x}`} x={x} y={62} s={0.95} r={x % 2 ? 10 : -6} fill={bf} />)}
      {/* Bak kayu */}
      <Rect x={106} y={78} width={124} height={38} rx={3} fill="#9A6B3C" />
      {[86, 98, 110].map((y) => <Rect key={y} x={106} y={y} width={124} height={2.2} fill="#7A522C" />)}
      {[108, 150, 190, 226].map((x) => <Rect key={x} x={x} y={78} width={4} height={38} fill="#7A522C" />)}
      <Rect x={102} y={114} width={132} height={8} rx={2} fill="#1E7A47" />
      {/* Kabin (menghadap kiri, arah truk berjalan) */}
      <Path d="M36 122 V96 q0 -6 4 -10 l18 -20 q4 -4 10 -4 h30 q6 0 6 6 v54 z" fill={`url(#${cab})`} />
      <Path d="M50 90 l14 -16 q2 -3 6 -3 h22 v19 z" fill="#CFEAFB" />
      <Path d="M54 88 l10 -12 h4 l-10 12 z" fill="#fff" opacity={0.6} />
      <Rect x={86} y={96} width={10} height={2.5} rx={1} fill="#145E36" />
      <Rect x={32} y={106} width={10} height={8} rx={2} fill="#F5CC5C" />
      <Rect x={30} y={116} width={78} height={8} rx={3} fill="#145E36" />
      <Circle cx={70} cy={102} r={7} fill="#F5CC5C" opacity={0.9} />
      <Path d="M66.5 102.5 l2.5 2.5 l5 -5" stroke="#145E36" strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function Wheel({ size }: { size: number }) {
  const R = WHEEL_R + 1;
  return (
    <Svg width={size} height={size} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}>
      <Circle r={WHEEL_R} fill="#141A17" />
      <Circle r={8} fill="#9FB0A7" />
      {/* Jari-jari pelek agar putaran terlihat */}
      {[0, 72, 144, 216, 288].map((a) => (
        <Rect key={a} x={-1} y={-7.5} width={2} height={5} rx={1} fill="#5B6B63" transform={`rotate(${a})`} />
      ))}
      <Circle r={3} fill="#3E4A44" />
    </Svg>
  );
}

function Officer({ width, height }: { width: number; height: number }) {
  const bottle = useGradId('pk-bottle-m');
  const bf = `url(#${bottle})`;
  return (
    <Svg width={width} height={height} viewBox={`${MAN.x} ${MAN.y} ${MAN.w} ${MAN.h}`}>
      <Defs>
        <LinearGradient id={bottle} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#CFEAFB" />
          <Stop offset="1" stopColor="#8FC5E6" />
        </LinearGradient>
      </Defs>
      <Rect x={264} y={112} width={8} height={30} rx={3} fill="#1B2A22" />
      <Rect x={276} y={112} width={8} height={30} rx={3} fill="#1B2A22" />
      <Rect x={261} y={140} width={12} height={5} rx={2} fill="#0B100D" />
      <Rect x={275} y={140} width={12} height={5} rx={2} fill="#0B100D" />
      <Path d="M256 80 q0 -12 18 -12 q18 0 18 12 v36 h-36 z" fill="#2FB866" />
      <Path d="M268 68 l6 10 l6 -10" fill="#E9F6EE" />
      <Rect x={262} y={92} width={24} height={4} fill="#F5CC5C" opacity={0.9} />
      <Circle cx={274} cy={56} r={12} fill="#E9B48A" />
      <Path d="M262 54 q0 -14 12 -14 q12 0 12 14 z" fill="#1E8E4E" />
      <Rect x={260} y={52} width={22} height={4} rx={2} fill="#145E36" />
      <Circle cx={278} cy={58} r={1.3} fill="#3A2A1E" />
      <Path d="M276 63 q2.5 2 5 0" stroke="#3A2A1E" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <BottleShape x={266} y={106} s={1.2} r={-12} fill={bf} />
      <BottleShape x={281} y={108} s={1.25} r={8} fill={bf} />
      <Path d="M256 86 q-6 14 6 22 h26 q10 -8 4 -22" fill="none" stroke="#2FB866" strokeWidth={7} strokeLinecap="round" />
      <Circle cx={262} cy={106} r={4} fill="#E9B48A" />
      <Circle cx={288} cy={106} r={4} fill="#E9B48A" />
    </Svg>
  );
}
