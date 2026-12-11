/**
 * Ikon truk untuk Waste Pickup. Ionicons tidak punya ikon truk (hanya mobil), jadi digambar
 * dengan react-native-svg agar tidak menambah font ikon baru ke APK.
 */
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function TruckIcon({ size = 24, color = '#fff', filled = false }: { size?: number; color?: string; filled?: boolean }) {
  const sw = 1.8;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Bak muatan */}
      <Rect x={1.6} y={5} width={12.2} height={10.4} rx={1.6}
        fill={filled ? color : 'none'} stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      {/* Kabin */}
      <Path d="M13.8 8.6h4.1l3.5 3.8v3h-7.6z"
        fill={filled ? color : 'none'} stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      {/* Jendela kabin (dikosongkan saat terisi) */}
      {filled ? <Path d="M15.4 10.1h1.9l1.9 2.1h-3.8z" fill="rgba(0,0,0,0.35)" /> : null}
      {/* Roda */}
      <Circle cx={6} cy={17.6} r={2.1} fill={filled ? color : 'none'} stroke={filled ? 'rgba(0,0,0,0.35)' : color} strokeWidth={sw} />
      <Circle cx={17.4} cy={17.6} r={2.1} fill={filled ? color : 'none'} stroke={filled ? 'rgba(0,0,0,0.35)' : color} strokeWidth={sw} />
    </Svg>
  );
}
