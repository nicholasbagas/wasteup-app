/**
 * Tong WasteUp 3D: badan tong 42 L + tutup Smart Lid v2, mengikuti model 3D di buku rakit
 * (artifact "WasteUp mesin + breadboard 3D"). Ukuran dalam mm, sama dengan model:
 * - badan: persegi 334 × 334, sudut r30, tinggi 500, meruncing ke bawah (88%), sabuk di 120 & 300,
 *   pegangan samping, 4 kaki, warna abu-biru #8fa3b0;
 * - tutup (alas di 433 dari lantai): rok hijau 352 × 352 × 77, dinding putih opal dengan profil
 *   175 mm di depan dan 240 mm di belakang, panel miring hitam G (jendela LCD 76 × 51),
 *   panel atas H, lubang botol Ø110 dan tombol Ø16 di panel depan F (tinggi 177 dari dek).
 * Digambar dengan proyeksi ortografis + pencahayaan Lambert sederhana, tanpa library 3D.
 * Ilustrasi, bukan gambar kerja.
 */
import React, { useMemo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useGradId } from '@/components/Brand';
import { FONT } from '@/components/AppText';

type V3 = [number, number, number];
type Face = { pts: V3[]; color: string; soft?: boolean };

const YAW = (34 * Math.PI) / 180; // kamera di depan-kanan
const PITCH = (19 * Math.PI) / 180; // sedikit dari atas
const cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
/** Arah ke kamera (untuk buang muka belakang & urutan gambar). */
const TO_CAM: V3 = [sy * cp, sp, cy * cp];
const LIGHT = norm([-0.25, 0.7, 0.67]);

function norm(v: V3): V3 { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Proyeksi ortografis ke layar (y layar ke bawah). */
const P = (p: V3): [number, number] => [p[0] * cy - p[2] * sy, -(-p[0] * sp * sy + p[1] * cp - p[2] * sp * cy)];

function hex(c: string): V3 { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(base: string, n: V3, amb = 0.66, dif = 0.36) {
  const k = amb + dif * Math.max(0, dot(n, LIGHT));
  const [r, g, b] = hex(base).map((x) => Math.min(255, Math.round(x * k)));
  return `rgb(${r},${g},${b})`;
}
const normal = (pts: V3[]) => norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
const pstr = (pts: V3[]) => pts.map((p) => P(p).map((v) => v.toFixed(1)).join(',')).join(' ');
/** Matriks SVG yang memetakan koordinat lokal bidang (u ke kanan, v ke bawah, mm) ke layar. */
function planeMatrix(o: V3, u: V3, v: V3) {
  const O = P(o), U = sub3(P(add3(o, u)), O), Vv = sub3(P(add3(o, v)), O);
  return `matrix(${U[0].toFixed(4)} ${U[1].toFixed(4)} ${Vv[0].toFixed(4)} ${Vv[1].toFixed(4)} ${O[0].toFixed(2)} ${O[1].toFixed(2)})`;
}
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a: [number, number], b: [number, number]): [number, number] => [a[0] - b[0], a[1] - b[1]];

/** Titik persegi bersudut bulat (searah jarum jam dilihat dari atas) di ketinggian y. */
function roundRect(w: number, r: number, y: number, seg = 5): V3[] {
  const out: V3[] = [];
  const corners: [number, number, number][] = [[w - r, w - r, 0], [-(w - r), w - r, 90], [-(w - r), -(w - r), 180], [w - r, -(w - r), 270]];
  for (const [cx, cz, a0] of corners) for (let i = 0; i <= seg; i++) {
    const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
    out.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]);
  }
  return out;
}
/** Dinding samping antara dua loop (atas & bawah), tiap segmen jadi satu muka. */
function band(top: V3[], bot: V3[], color: string): Face[] {
  const f: Face[] = [];
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length;
    f.push({ pts: [bot[j], bot[i], top[i], top[j]], color, soft: true });
  }
  return f;
}
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string): Face[] {
  const v = (x: number, y: number, z: number): V3 => [x, y, z];
  return [
    { pts: [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)], color }, // depan
    { pts: [v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1)], color }, // kanan
    { pts: [v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0)], color }, // atas
    { pts: [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)], color }, // kiri
    { pts: [v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0)], color }, // belakang
  ];
}
function circle3(c: V3, r: number, axisU: V3, axisV: V3, n = 40): V3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return add3(c, add3(scale(axisU, r * Math.cos(a)), scale(axisV, r * Math.sin(a))));
  });
}
const scale = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];

const T = 433; // alas tutup dari lantai
const BODY = '#8fa3b0', BODY_DK = '#7d909c', FOOT = '#6b7d88';
const OPAL = '#f3f4ef', GREEN = '#1f5a3c', BLACK = '#1b1e1d';
const SLOPE_A = Math.atan2(65, 176);

/** Satu kelompok muka: buang yang membelakangi kamera, urutkan dari yang terjauh. */
function render(faces: Face[]) {
  return faces
    .map((f) => ({ f, n: normal(f.pts) }))
    .filter(({ n }) => dot(n, TO_CAM) > 0.001)
    .map(({ f, n }) => ({ f, n, d: f.pts.reduce((s, p) => s + dot(p, TO_CAM), 0) / f.pts.length }))
    .sort((a, b) => a.d - b.d);
}

function buildScene() {
  const taper = (h: number) => 0.88 + 0.12 * (h / 500);
  const at = (loop: V3[], h: number, k: number) => loop.map(([x, , z]) => [x * k, h, z * k] as V3);
  const base = roundRect(167, 30, 0);
  // badan tong (dari 6 mm, di atas kaki) sampai 500, lalu bibir sampai 510
  const body = band(at(base, 500, taper(500)), at(base, 6, taper(6)), BODY);
  const belts: Face[] = [];
  for (const h of [120, 300]) {
    const k = taper(h) * (170 / 167);
    belts.push(...band(at(base, h + 6, k), at(base, h, k), BODY));
  }
  const feet: Face[] = [];
  for (const x of [-125, 125]) for (const z of [-125, 125]) feet.push(...box(x - 15, x + 15, 0, 6, z - 15, z + 15, FOOT));
  const handles: Face[] = [];
  for (const s of [-1, 1]) {
    handles.push(...box(s * 174 - 7, s * 174 + 7, T - 40, T - 30, -60, 60, BODY_DK));
    for (const z of [-60, 60]) handles.push(...box(s * 170 - 5, s * 170 + 5, T - 57, T - 33, z - 4, z + 4, BODY_DK));
  }
  // tutup
  const skirt = box(-176, 176, T, T + 77, -176, 176, GREEN);
  const y0 = T + 77, yF = T + 255, yT = T + 320;
  const walls: Face[] = [
    { pts: [[-176, y0, 176], [176, y0, 176], [176, yF, 176], [-176, yF, 176]], color: OPAL }, // F depan
    { pts: [[176, y0, 176], [176, y0, -176], [176, yT, -176], [176, yT, 0], [176, yF, 176]], color: OPAL }, // D kanan
    { pts: [[-176, y0, -176], [-176, y0, 176], [-176, yF, 176], [-176, yT, 0], [-176, yT, -176]], color: OPAL }, // D kiri
    { pts: [[-176, yT, 0], [176, yT, 0], [176, yT, -176], [-176, yT, -176]], color: OPAL }, // H atas
    { pts: [[-176, yF, 176], [176, yF, 176], [176, yT, 0], [-176, yT, 0]], color: BLACK }, // G miring
  ];
  return { groups: [feet, body, belts, handles, skirt, walls].map(render) };
}

/** Semua titik untuk batas gambar. */
function bounds() {
  const pts: V3[] = [];
  for (const x of [-182, 182]) for (const z of [-182, 182]) for (const y of [0, T + 320]) pts.push([x, y, z]);
  const xy = pts.map(P);
  const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
  const pad = 14;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 + 10 };
}
const SCENE = buildScene();
const BOX = bounds();
const QR = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];

export function Bin3D({ width = 300, active = true }: { width?: number; active?: boolean }) {
  const gid = { hole: useGradId('h3'), glow: useGradId('g3'), shad: useGradId('s3') };
  const led = active ? '#3DBA80' : '#8FA3A0';
  const decals = useMemo(() => {
    const front = (x: number, y: number): V3 => [x, y, 176.6];
    const holeC = front(0, T + 177);
    const ux: V3 = [1, 0, 0], uy: V3 = [0, 1, 0];
    // bidang panel miring: u ke kanan, v menuruni lereng (dari atas ke depan)
    const vS: V3 = [0, -Math.sin(SLOPE_A), Math.cos(SLOPE_A)];
    const nS = cross(ux, vS); // normal keluar
    const lift = scale(nS, -0.8);
    const slopeAt = (s: number): V3 => add3([0, T + 320, 0], add3(scale(vS, s), lift));
    return {
      glow: pstr(circle3(holeC, 68, ux, uy)),
      ring: pstr(circle3(holeC, 61, ux, uy)),
      hole: pstr(circle3(holeC, 55, ux, uy)),
      lip: pstr(circle3(add3(holeC, [0, 0, -6]), 55, ux, uy)),
      leds: Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return P(add3(holeC, [60.5 * Math.cos(a), 60.5 * Math.sin(a), 0]));
      }),
      btnRing: pstr(circle3(front(125, T + 177), 10.5, ux, uy, 24)),
      btn: pstr(circle3(front(125, T + 177.5), 7, ux, uy, 24)),
      hc: P(holeC),
      lcd: planeMatrix(add3(slopeAt(58.3), [-38, 0, 0]), ux, vS),
      sticker: planeMatrix(front(-62, T + 114), ux, [0, -1, 0]),
    };
  }, []);
  const h = (width * BOX.h) / BOX.w;
  return (
    <Svg width={width} height={h} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`}>
      <Defs>
        <RadialGradient id={gid.hole} cx="0.5" cy="0.4" r="0.6"><Stop offset="0" stopColor="#000" /><Stop offset="0.7" stopColor="#121615" /><Stop offset="1" stopColor="#3a4440" /></RadialGradient>
        <RadialGradient id={gid.glow} cx="0.5" cy="0.5" r="0.5"><Stop offset="0.72" stopColor={led} stopOpacity="0.55" /><Stop offset="1" stopColor={led} stopOpacity="0" /></RadialGradient>
        <RadialGradient id={gid.shad} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#000" stopOpacity="0.5" /><Stop offset="1" stopColor="#000" stopOpacity="0" /></RadialGradient>
      </Defs>
      {/* bayangan lantai */}
      {(() => { const c = P([0, 0, 0]); return <Ellipse cx={c[0]} cy={c[1]} rx={270} ry={95} fill={`url(#${gid.shad})`} />; })()}
      {SCENE.groups.map((g, gi) => (
        <G key={gi}>
          {g.map(({ f, n }, i) => (
            <Polygon key={i} points={pstr(f.pts)} fill={shade(f.color, n)} stroke={f.soft ? shade(f.color, n) : shade(f.color, n, 0.5, 0.3)} strokeWidth={f.soft ? 0.6 : 0.8} strokeLinejoin="round" />
          ))}
        </G>
      ))}
      {/* panel miring: jendela LCD 76 × 51 dengan QR sesi */}
      <G transform={decals.lcd}>
        <Rect x={-2} y={-2} width={80} height={55} rx={2} fill="#0a0c0b" />
        <Rect x={0} y={0} width={76} height={51} fill="#EAF6EF" />
        <Rect x={4} y={5} width={41} height={41} fill="#fff" />
        {QR.flatMap((row, r) => row.split('').map((c, k) => (c === '1' ? <Rect key={`${r}-${k}`} x={6 + k * 2.6} y={7 + r * 2.6} width={2.6} height={2.6} fill="#0B0F0D" /> : null)))}
        <Path d="M27 8h4v4h-4zM34 8h4v4h-4zM27 16h8v4h-8zM31 24h4v8h-4zM38 20h4v4h-4zM27 34h4v8h-4zM35 36h7v4h-7zM8 28h8v4h-8zM14 36h4v6h-4zM39 28h4v4h-4z" fill="#0B0F0D" />
        <SvgText x={61} y={22} fontSize={8} fill="#11704A" textAnchor="middle" fontFamily={FONT.bold}>SCAN</SvgText>
        <SvgText x={61} y={32} fontSize={6} fill="#11704A" textAnchor="middle" fontFamily={FONT.semibold}>WasteUp</SvgText>
      </G>
      {/* cincin LED bersinar di balik panel opal + lubang botol Ø110 */}
      <Polygon points={decals.glow} fill={`url(#${gid.glow})`} />
      <Polygon points={decals.ring} fill="none" stroke={led} strokeWidth={3} strokeOpacity={0.55} />
      <Polygon points={decals.hole} fill="#2b3330" />
      <Polygon points={decals.lip} fill={`url(#${gid.hole})`} />
      {decals.leds.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={2.6} fill={active ? '#E9FFF3' : '#C9D3CF'} opacity={0.9} />)}
      {/* tombol Ø16 */}
      <Polygon points={decals.btnRing} fill="#b9bec2" stroke="#8d9296" strokeWidth={0.8} />
      <Polygon points={decals.btn} fill={active ? '#2FB866' : '#1f8a50'} />
      {/* stiker kecil di panel depan */}
      <G transform={decals.sticker}>
        <Rect x={0} y={0} width={124} height={13} rx={3} fill="#FFE27A" />
        <SvgText x={62} y={9.4} fontSize={7.6} fill="#1F2A24" textAnchor="middle" fontFamily={FONT.bold}>BOTOL PLASTIK SAJA</SvgText>
      </G>
    </Svg>
  );
}
