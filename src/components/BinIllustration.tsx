/**
 * Ilustrasi WasteUp Smart Lid v2 di atas badan tong 42 L.
 * Proporsi mengikuti spesifikasi: tutup 352 × 352 × 320 mm, badan 348 × 510 × 334 mm,
 * tinggi total ±753 mm (skala ±0,62 px/mm). Warna: rok tutup hijau tua, dinding/dek
 * putih opal, panel miring hitam, lorong pemeriksaan bening.
 * Ini ilustrasi skematis untuk edukasi, bukan gambar kerja.
 */
import React from 'react';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText, Ellipse } from 'react-native-svg';

export type BinView = 'depan' | 'samping' | 'belakang' | 'potongan';

const C = {
  skirt: '#0E5A3A', opal: '#F7F8F6', opalEdge: '#D9DEDB', panel: '#141816', lcd: '#EAF6EF',
  body: '#3E8C63', bodyDark: '#2F7350', led: '#3DBA80', acrylic: 'rgba(160,210,235,0.35)', acrylicEdge: '#7FB8D6',
  metal: '#9AA3A0', label: '#11704A', red: '#C8372D', amber: '#E0A100',
};

/** Komponen bernomor untuk tampilan potongan (sesuai pin firmware v2). */
export const CUTAWAY_PARTS: { n: number; name: string; detail: string }[] = [
  { n: 1, name: 'LCD ILI9488 3,5″', detail: 'Menampilkan QR sesi (berganti 30 dtk) & status · SPI CS5 RST4 DC2 MOSI23 SCK18' },
  { n: 2, name: 'Lubang masuk Ø110 mm + cincin LED WS2812B', detail: 'Botol masuk rebah, bagian bawah dulu · LED GPIO26' },
  { n: 3, name: 'Lorong pemeriksaan akrilik bening', detail: 'Lebar dalam 124 mm' },
  { n: 4, name: 'Scanner barcode GM65', detail: 'Di atap lorong, membaca barcode yang menghadap ke atas · RX34 TX25' },
  { n: 5, name: '2 × sensor ToF VL53L0X', detail: 'Mengukur diameter bila barcode tidak terbaca · SDA21 SCL22 XSHUT32' },
  { n: 6, name: 'Talang V + load cell 3 kg (HX711)', detail: 'Menimbang botol · DT16 SCK17' },
  { n: 7, name: 'Sensor induktif LJ12A3', detail: 'Mendeteksi logam/kaleng → ditolak · GPIO35 via PC817' },
  { n: 8, name: 'Servo MG996R', detail: 'Memiringkan talang ±35° saat botol diterima · GPIO13' },
  { n: 9, name: 'Ultrasonik (level isi)', detail: 'Di bawah dek, mengukur kepenuhan tong · TRIG14 ECHO33' },
  { n: 10, name: 'ESP32 DOIT DEVKIT V1', detail: 'Pengendali utama, Wi-Fi ke server, HMAC-SHA256' },
  { n: 11, name: 'Tombol Mulai/Selesai + buzzer', detail: 'Tombol GPIO15 · buzzer GPIO19' },
];

function Body() {
  // Badan tong meruncing ke bawah, dengan pegangan samping.
  return (
    <G>
      <Path d="M28 262 L332 262 L314 500 Q312 512 300 512 L60 512 Q48 512 46 500 Z" fill={C.body} />
      <Path d="M28 262 L332 262 L330 286 L30 286 Z" fill={C.bodyDark} />
      <Rect x={8} y={300} width={22} height={46} rx={8} fill={C.bodyDark} />
      <Rect x={330} y={300} width={22} height={46} rx={8} fill={C.bodyDark} />
      <Path d="M150 380 l15 -26 l15 26 m-30 0 h30" stroke="#E8F6EF" strokeWidth={4} fill="none" strokeLinejoin="round" />
      <SvgText x={180} y={420} fontSize={13} fill="#E8F6EF" textAnchor="middle" fontWeight="bold">TONG 42 L</SvgText>
    </G>
  );
}

function Front({ active }: { active?: boolean }) {
  return (
    <G>
      <Body />
      <Rect x={22} y={232} width={316} height={34} rx={6} fill={C.skirt} />
      <Path d="M34 232 L34 92 Q34 62 64 62 L296 62 Q326 62 326 92 L326 232 Z" fill={C.opal} stroke={C.opalEdge} strokeWidth={2} />
      {/* Panel miring hitam dengan LCD */}
      <Path d="M70 70 L290 70 L300 128 L60 128 Z" fill={C.panel} />
      <Rect x={140} y={78} width={80} height={44} rx={3} fill={C.lcd} />
      <G>
        <Rect x={148} y={83} width={34} height={34} fill="#fff" />
        <Path d="M150 85h8v8h-8zM172 85h8v8h-8zM150 107h8v8h-8zM161 96h4v4h-4zM167 102h6v4h-6zM163 88h4v6h-4z" fill="#000" />
        <SvgText x={200} y={97} fontSize={7} fill={C.label} textAnchor="middle" fontWeight="bold">SCAN</SvgText>
        <SvgText x={200} y={107} fontSize={6} fill={C.label} textAnchor="middle">WasteUp</SvgText>
      </G>
      {/* Lubang botol + cincin LED */}
      <Circle cx={180} cy={176} r={40} fill={active ? C.led : '#5ACB98'} opacity={0.9} />
      <Circle cx={180} cy={176} r={34} fill="#0B0F0D" />
      <Ellipse cx={180} cy={182} rx={22} ry={8} fill="#1F2A24" />
      {/* Tombol */}
      <Circle cx={280} cy={176} r={12} fill={C.skirt} />
      <Circle cx={280} cy={176} r={7} fill="#3DBA80" />
      <SvgText x={280} y={202} fontSize={8} fill="#5F6B65" textAnchor="middle">MULAI/SELESAI</SvgText>
      {/* Stiker */}
      <Rect x={118} y={222} width={124} height={0} />
      <Rect x={110} y={212} width={140} height={16} rx={4} fill="#FFE27A" />
      <SvgText x={180} y={224} fontSize={9} fill="#1F2A24" textAnchor="middle" fontWeight="bold">BOTOL PLASTIK SAJA</SvgText>
      <SvgText x={180} y={252} fontSize={10} fill="#E8F6EF" textAnchor="middle" fontWeight="bold">WasteUp</SvgText>
    </G>
  );
}

function Side() {
  return (
    <G>
      <Body />
      <Rect x={22} y={232} width={316} height={34} rx={6} fill={C.skirt} />
      <Path d="M34 232 L34 92 Q34 62 64 62 L296 62 Q326 62 326 92 L326 232 Z" fill={C.opal} stroke={C.opalEdge} strokeWidth={2} />
      {/* Panel miring tampak samping */}
      <Path d="M34 140 L34 92 Q34 70 56 66 L110 62 L60 140 Z" fill={C.panel} />
      {/* Lorong bening terlihat lewat jendela samping */}
      <Rect x={60} y={150} width={240} height={60} rx={6} fill={C.acrylic} stroke={C.acrylicEdge} strokeWidth={2} />
      <Path d="M80 200 L290 196" stroke={C.metal} strokeWidth={4} />
      <SvgText x={180} y={182} fontSize={10} fill="#1D5FA8" textAnchor="middle">lorong pemeriksaan bening</SvgText>
      <SvgText x={180} y={252} fontSize={10} fill="#E8F6EF" textAnchor="middle" fontWeight="bold">352 × 352 × 320 mm</SvgText>
    </G>
  );
}

function Back() {
  return (
    <G>
      <Body />
      <Rect x={22} y={232} width={316} height={34} rx={6} fill={C.skirt} />
      <Path d="M34 232 L34 92 Q34 62 64 62 L296 62 Q326 62 326 92 L326 232 Z" fill={C.opal} stroke={C.opalEdge} strokeWidth={2} />
      <Rect x={140} y={170} width={80} height={40} rx={6} fill="#E3E8E5" />
      <Circle cx={162} cy={190} r={8} fill="#1F2A24" />
      <Circle cx={162} cy={190} r={3} fill="#9AA3A0" />
      <Rect x={186} y={180} width={22} height={20} rx={3} fill={C.red} />
      <SvgText x={180} y={226} fontSize={9} fill="#5F6B65" textAnchor="middle">Port daya 12 V · saklar</SvgText>
      <SvgText x={180} y={120} fontSize={11} fill="#8A958F" textAnchor="middle">Tampak belakang</SvgText>
    </G>
  );
}

function Num({ x, y, n, hl }: { x: number; y: number; n: number; hl?: boolean }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={9} fill={hl ? C.amber : C.label} />
      <SvgText x={x} y={y + 3.5} fontSize={10} fill="#fff" textAnchor="middle" fontWeight="bold">{n}</SvgText>
    </G>
  );
}

function Cutaway({ highlight, tilt }: { highlight?: number[]; tilt?: boolean }) {
  const hl = (n: number) => highlight?.includes(n);
  return (
    <G>
      <Body />
      <Rect x={22} y={232} width={316} height={34} rx={6} fill={C.skirt} />
      {/* Garis luar tutup (dipotong) */}
      <Path d="M34 232 L34 92 Q34 62 64 62 L296 62 Q326 62 326 92 L326 232" fill="rgba(247,248,246,0.55)" stroke={C.opalEdge} strokeWidth={2} strokeDasharray="6 4" />
      <Path d="M34 128 L34 92 Q34 70 56 66 L100 62 L60 128 Z" fill={C.panel} />
      <Rect x={40} y={80} width={10} height={36} fill={C.lcd} />
      <Num x={20} y={98} n={1} hl={hl(1)} />
      {/* Lubang masuk depan + LED */}
      <Rect x={34} y={150} width={8} height={58} fill={C.led} />
      <Num x={20} y={180} n={2} hl={hl(2)} />
      {/* Lorong akrilik */}
      <Rect x={44} y={140} width={250} height={76} rx={4} fill={C.acrylic} stroke={C.acrylicEdge} strokeWidth={1.5} />
      <Num x={160} y={132} n={3} hl={hl(3)} />
      {/* Sensor atap */}
      <Rect x={120} y={124} width={44} height={14} rx={2} fill="#2A2F2C" />
      <Path d="M142 138 L130 206 M142 138 L154 206" stroke={C.red} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
      <Num x={110} y={116} n={4} hl={hl(4)} />
      <Rect x={190} y={126} width={14} height={10} fill="#5B2A86" />
      <Rect x={226} y={126} width={14} height={10} fill="#5B2A86" />
      <Num x={248} y={116} n={5} hl={hl(5)} />
      {/* Talang V di atas load cell, berporos */}
      <G rotation={tilt ? 12 : 0} origin="270, 214">
        <Path d="M60 196 L280 196 L274 214 L66 214 Z" fill="#E5EAE7" stroke={C.metal} strokeWidth={2} />
        <Ellipse cx={150} cy={190} rx={70} ry={10} fill="rgba(61,186,128,0.35)" stroke="#3DBA80" strokeWidth={1.5} />
      </G>
      <Rect x={140} y={218} width={60} height={8} fill="#B0B8B4" />
      <Num x={110} y={232} n={6} hl={hl(6)} />
      {/* Induktif */}
      <Rect x={226} y={218} width={10} height={14} fill="#E0A100" />
      <Num x={250} y={238} n={7} hl={hl(7)} />
      {/* Servo */}
      <Rect x={286} y={196} width={24} height={30} rx={3} fill="#1F2A24" />
      <Num x={318} y={186} n={8} hl={hl(8)} />
      {/* Lubang jatuh ke badan tong (belakang) */}
      <Path d="M250 266 L300 266" stroke="#0B0F0D" strokeWidth={6} />
      {tilt ? <Path d="M290 230 q10 30 0 60" stroke="#3DBA80" strokeWidth={2.5} fill="none" strokeDasharray="5 4" /> : null}
      {/* Ultrasonik di bawah dek */}
      <Rect x={70} y={268} width={36} height={12} rx={3} fill="#1D5FA8" />
      <Path d="M80 280 L72 330 M96 280 L104 330" stroke="#1D5FA8" strokeWidth={1} strokeDasharray="3 3" />
      <Num x={60} y={300} n={9} hl={hl(9)} />
      {/* ESP32 di belakang atas */}
      <Rect x={250} y={76} width={50} height={36} rx={3} fill="#1B3A6B" />
      <Rect x={262} y={84} width={20} height={14} fill="#C0C7CF" />
      <Num x={312} y={70} n={10} hl={hl(10)} />
      <Num x={210} y={86} n={11} hl={hl(11)} />
      <Circle cx={226} cy={96} r={6} fill="#3DBA80" />
    </G>
  );
}

export function BinIllustration({ view = 'depan', width = 300, highlight, tilt, active }: {
  view?: BinView; width?: number; highlight?: number[]; tilt?: boolean; active?: boolean;
}) {
  return (
    <Svg width={width} height={(width * 520) / 360} viewBox="0 0 360 520">
      <Ellipse cx={180} cy={514} rx={150} ry={6} fill="rgba(0,0,0,0.08)" />
      {view === 'depan' && <Front active={active} />}
      {view === 'samping' && <Side />}
      {view === 'belakang' && <Back />}
      {view === 'potongan' && <Cutaway highlight={highlight} tilt={tilt} />}
      <Line x1={0} y1={0} x2={0} y2={0} />
    </Svg>
  );
}

export function MiniBin({ size = 56, color = '#11704A' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect x={14} y={20} width={36} height={6} rx={2} fill={color} />
      <Path d="M17 26 h30 l-3 30 q0 3 -3 3 h-18 q-3 0 -3 -3 z" fill={color} opacity={0.85} />
      <Rect x={16} y={8} width={32} height={13} rx={4} fill="#F7F8F6" stroke={color} strokeWidth={2} />
      <Circle cx={32} cy={14} r={3.5} fill={color} />
      <Polygon points="27,40 32,33 37,40" fill="#fff" />
    </Svg>
  );
}
