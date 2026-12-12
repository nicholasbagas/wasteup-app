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

export const MAX_ACTIVE_PICKUPS = 2;
/**
 * Minimal botol per penjemputan, dihitung petugas saat diambil.
 * Hitungan untung-rugi (12 Des 2026, angka asumsi): botol ±18 g × PET bersih ±Rp3.700/kg ≈ Rp67/botol.
 * Satu titik dalam rute yang dikelompokkan per area ≈ 10 menit petugas (UMK Surabaya 2026) + bensin ≈ Rp5.600,
 * impas ±84 botol tanpa poin. Nicholas memilih 50 botol: selisih ±Rp2.300 per titik disubsidi (sponsor/HaaS).
 * Ubah di sini bila harga/biaya berubah.
 */
export const PICKUP_MIN_BOTTLES = 50;
export const SLA_TEXT = '1–3 hari kerja';

export const PICKUP_ITEM = 'Botol Plastik PET/HDPE';

export const TIME_SLOTS: { k: 'morning' | 'afternoon'; label: string }[] = [
  { k: 'morning', label: 'Pagi (08:00 – 12:00)' },
  { k: 'afternoon', label: 'Siang (12:00 – 16:00)' },
];
export const slotLabel = (k: string) => TIME_SLOTS.find((s) => s.k === k)?.label ?? '-';

export const PICKUP_STATUS: Record<PickupStatus, { label: string; badge: string; color: string; bg: string }> = {
  waiting: { label: 'Menunggu Petugas', badge: 'MENUNGGU PENJEMPUTAN', color: PICKUP_GOLD, bg: '#2E2610' },
  assigned: { label: 'Petugas Ditugaskan', badge: 'MENUNGGU PENJEMPUTAN', color: PICKUP_GOLD, bg: '#2E2610' },
  ready: { label: 'Sampah Dijemput', badge: 'READY', color: PICKUP_GREEN, bg: '#123D27' },
  cancelled: { label: 'Dibatalkan', badge: 'DIBATALKAN', color: '#FF7A6B', bg: '#3A1714' },
};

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
