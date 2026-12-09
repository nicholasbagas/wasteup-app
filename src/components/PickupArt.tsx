import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useGradId } from '@/components/Brand';

/** Ilustrasi Waste Pickup: truk bak terbuka berisi botol + petugas WasteUp membawa botol. SVG murni (tanpa gambar). */
export function PickupArt({ width = 340 }: { width?: number }) {
  const sky = useGradId('pk-sky');
  const cab = useGradId('pk-cab');
  const bottle = useGradId('pk-bottle');
  const h = (width * 170) / 340;

  const Bottle = ({ x, y, s = 1, r = 0 }: { x: number; y: number; s?: number; r?: number }) => (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Rect x={-2.6} y={-20} width={5.2} height={4} rx={1} fill="#2FB866" />
      <Path d="M-2.6 -16 h5.2 l3.4 5 v16 a3 3 0 0 1 -3 3 h-6 a3 3 0 0 1 -3 -3 v-16 z" fill={`url(#${bottle})`} stroke="#5E9FC4" strokeWidth={0.6} />
      <Rect x={-6} y={-4} width={12} height={4.5} fill="#E9F6FF" opacity={0.9} />
      <Rect x={-4.3} y={-9} width={1.4} height={12} rx={0.7} fill="#fff" opacity={0.55} />
    </G>
  );

  return (
    <View style={{ width, height: h }} accessible accessibilityRole="image" accessibilityLabel="Ilustrasi truk penjemputan berisi botol plastik dan petugas WasteUp">
      <Svg width={width} height={h} viewBox="0 0 340 170">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1C5A38" />
            <Stop offset="1" stopColor="#0D2619" />
          </LinearGradient>
          <LinearGradient id={cab} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4CCB82" />
            <Stop offset="1" stopColor="#23955A" />
          </LinearGradient>
          <LinearGradient id={bottle} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#CFEAFB" />
            <Stop offset="1" stopColor="#8FC5E6" />
          </LinearGradient>
        </Defs>
        <Rect width={340} height={170} fill={`url(#${sky})`} />
        {/* Latar: bangunan samar + daun */}
        <G opacity={0.18} fill="#5FD394">
          <Rect x={12} y={40} width={34} height={100} rx={4} />
          <Rect x={52} y={62} width={26} height={78} rx={4} />
          <Rect x={300} y={34} width={30} height={106} rx={4} />
        </G>
        <Path d="M322 28 c-18 2 -28 16 -26 34 c16 -2 28 -14 26 -34 z" fill="#2FB866" opacity={0.35} />
        {/* Jalan */}
        <Rect x={0} y={140} width={340} height={30} fill="#0A1F14" />
        <Rect x={0} y={140} width={340} height={3} fill="#1F4631" />
        <Ellipse cx={140} cy={147} rx={120} ry={6} fill="#000" opacity={0.35} />
        <Ellipse cx={278} cy={147} rx={30} ry={5} fill="#000" opacity={0.35} />

        {/* Muatan botol (di belakang bak) */}
        {[118, 132, 146, 160, 174, 188, 202, 216].map((x, i) => (
          <Bottle key={`b${x}`} x={x} y={i % 2 ? 76 : 70} s={1.05} r={i % 3 === 0 ? -8 : i % 3 === 1 ? 6 : 0} />
        ))}
        {[125, 153, 181, 209].map((x) => <Bottle key={`c${x}`} x={x} y={62} s={0.95} r={x % 2 ? 10 : -6} />)}

        {/* Bak kayu */}
        <Rect x={106} y={78} width={124} height={38} rx={3} fill="#9A6B3C" />
        {[86, 98, 110].map((y) => <Rect key={y} x={106} y={y} width={124} height={2.2} fill="#7A522C" />)}
        {[108, 150, 190, 226].map((x) => <Rect key={x} x={x} y={78} width={4} height={38} fill="#7A522C" />)}
        <Rect x={102} y={114} width={132} height={8} rx={2} fill="#1E7A47" />

        {/* Kabin (menghadap kiri) */}
        <Path d="M36 122 V96 q0 -6 4 -10 l18 -20 q4 -4 10 -4 h30 q6 0 6 6 v54 z" fill={`url(#${cab})`} />
        <Path d="M50 90 l14 -16 q2 -3 6 -3 h22 v19 z" fill="#CFEAFB" />
        <Path d="M54 88 l10 -12 h4 l-10 12 z" fill="#fff" opacity={0.6} />
        <Rect x={86} y={96} width={10} height={2.5} rx={1} fill="#145E36" />
        <Rect x={32} y={106} width={10} height={8} rx={2} fill="#F5CC5C" />
        <Rect x={30} y={116} width={78} height={8} rx={3} fill="#145E36" />
        <Circle cx={70} cy={102} r={7} fill="#F5CC5C" opacity={0.9} />
        <Path d="M66.5 102.5 l2.5 2.5 l5 -5" stroke="#145E36" strokeWidth={1.8} fill="none" strokeLinecap="round" />

        {/* Roda */}
        {[66, 196].map((x) => (
          <G key={x}>
            <Circle cx={x} cy={128} r={15} fill="#141A17" />
            <Circle cx={x} cy={128} r={8} fill="#9FB0A7" />
            <Circle cx={x} cy={128} r={3} fill="#3E4A44" />
          </G>
        ))}

        {/* Petugas */}
        <G>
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
          {/* Botol dalam pelukan */}
          <Bottle x={266} y={106} s={1.2} r={-12} />
          <Bottle x={281} y={108} s={1.25} r={8} />
          <Path d="M256 86 q-6 14 6 22 h26 q10 -8 4 -22" fill="none" stroke="#2FB866" strokeWidth={7} strokeLinecap="round" />
          <Circle cx={262} cy={106} r={4} fill="#E9B48A" />
          <Circle cx={288} cy={106} r={4} fill="#E9B48A" />
        </G>
      </Svg>
    </View>
  );
}
