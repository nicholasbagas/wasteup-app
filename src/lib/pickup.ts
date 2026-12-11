import type { PickupRequest, PickupStatus } from './types';

/**
 * Waste Pickup — konstanta & label bersama layar pengguna, admin, dan pratinjau.
 * Sesuai ketentuan WasteUp, penjemputan HANYA untuk botol plastik PET/HDPE.
 * Aturan final (validasi, batas 2 penjemputan aktif, perubahan status) ada di server:
 * supabase/migrations/20261209030000_pickups.sql.
 */

/** Warna status sesuai rancangan: emas = menunggu, hijau terang = READY. */
export const PICKUP_GOLD = '#D4A437';
export const PICKUP_GREEN = '#3DBA80';

/**
 * Perkiraan kasar jumlah botol per kg untuk teks bantu. Hanya tampilan, bukan dasar poin.
 * Berat botol PET kosong: 1,5 L air ±27–31 g, 0,5 L air ±16–18 g (plastech.pl, "Optimising the weight
 * of PET packaging"); botol modern bisa lebih ringan. Jadi 1 kg ≈ 30 botol besar s.d. ≈ 60 botol kecil.
 */
export const BOTTLE_G_LARGE = 30;
export const BOTTLE_G_SMALL = 16;
export function bottleRange(kg: number): [number, number] {
  const r10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);
  return [r10((kg * 1000) / BOTTLE_G_LARGE), r10((kg * 1000) / BOTTLE_G_SMALL)];
}
export const WEIGHT_MIN_KG = 1;
export const WEIGHT_MAX_KG = 100;
export const MAX_ACTIVE_PICKUPS = 2;
export const SLA_TEXT = '1–3 hari kerja';

export const PICKUP_ITEM = 'Botol Plastik PET/HDPE';

export const TIME_SLOTS: { k: 'morning' | 'afternoon'; label: string }[] = [
  { k: 'morning', label: 'Pagi (08:00 – 12:00)' },
  { k: 'afternoon', label: 'Siang (12:00 – 16:00)' },
];
export const slotLabel = (k: string) => TIME_SLOTS.find((s) => s.k === k)?.label ?? '-';

export const PICKUP_STATUS: Record<PickupStatus, { label: string; badge: string; color: string; bg: string }> = {
  waiting: { label: 'Menunggu Petugas', badge: 'WAITING FOR PICKUP', color: PICKUP_GOLD, bg: '#2E2610' },
  assigned: { label: 'Petugas Ditugaskan', badge: 'WAITING FOR PICKUP', color: PICKUP_GOLD, bg: '#2E2610' },
  ready: { label: 'Sampah Dijemput', badge: 'READY', color: PICKUP_GREEN, bg: '#123D27' },
  cancelled: { label: 'Dibatalkan', badge: 'DIBATALKAN', color: '#FF7A6B', bg: '#3A1714' },
};

export function weightHint(kg: number): string {
  const [lo, hi] = bottleRange(kg);
  return `${fmtKg(kg)} (±${fmtInt(lo)}–${fmtInt(hi)} botol)`;
}
const fmtInt = (n: number) => Math.round(n).toLocaleString('id-ID');
export function fmtKg(kg: number | null | undefined): string {
  const n = Number(kg ?? 0);
  return `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`;
}

/** Sama dengan normalisasi di server: spasi/strip dibuang, +62/62 → 0. */
export function normalizePhone(p: string): string {
  return p.trim().replace(/[\s-]/g, '').replace(/^\+62/, '0').replace(/^62/, '0');
}
export const isValidPhone = (p: string) => /^08[0-9]{8,11}$/.test(normalizePhone(p));

/** Langkah pelacak 01–04 sesuai rancangan. */
export function pickupSteps(p: PickupRequest): { label: string; state: 'done' | 'active' | 'todo' | 'failed'; note: string }[] {
  const s = p.status;
  if (s === 'cancelled') {
    return [
      { label: 'Permintaan Dibuat', state: 'done', note: 'Selesai' },
      { label: p.cancelled_by === 'admin' ? 'Dibatalkan tim WasteUp' : 'Dibatalkan olehmu', state: 'failed', note: 'Batal' },
    ];
  }
  return [
    { label: 'Permintaan Dibuat', state: 'done', note: 'Selesai' },
    { label: s === 'waiting' ? 'Menunggu Petugas' : 'Petugas Ditugaskan', state: s === 'waiting' ? 'active' : 'done', note: s === 'waiting' ? 'Berlangsung' : 'Selesai' },
    { label: 'Sampah Dijemput', state: s === 'ready' ? 'done' : s === 'assigned' ? 'active' : 'todo', note: s === 'ready' ? 'Selesai' : s === 'assigned' ? 'Berlangsung' : 'Belum' },
    { label: s === 'ready' ? 'Status READY' : 'Selesai & Verifikasi', state: s === 'ready' ? 'done' : 'todo', note: s === 'ready' ? 'Aktif' : 'Belum' },
  ];
}
