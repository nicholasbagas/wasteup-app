const nf = new Intl.NumberFormat('id-ID');
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

export const fmtInt = (n: number | null | undefined) => nf.format(Math.round(Number(n ?? 0)));
export const fmtDec = (n: number | null | undefined) => nf1.format(Number(n ?? 0));

export function fmtWeight(g: number | null | undefined): string {
  const v = Number(g ?? 0);
  return v >= 1000 ? `${fmtDec(v / 1000)} kg` : `${fmtDec(v)} g`;
}

export function fmtVolume(ml: number | null | undefined): string {
  const v = Number(ml ?? 0);
  return v >= 1000 ? `${fmtDec(v / 1000)} L` : `${fmtInt(v)} ml`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}.${mm}`;
}
export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}.${String(d.getSeconds()).padStart(2, '0')}`;
}
export function fmtDuration(fromIso: string, toIso?: string | null): string {
  const s = Math.max(0, Math.floor(((toIso ? new Date(toIso) : new Date()).getTime() - new Date(fromIso).getTime()) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function bottleLabel(d: { product_name?: string | null; volume_ml?: number | null; material?: string | null }): string {
  if (d.product_name) return d.product_name;
  if (d.volume_ml) return `Botol ${fmtVolume(d.volume_ml)}${d.material && d.material !== 'UNKNOWN' ? ` ${d.material}` : ''}`;
  return 'Botol';
}

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu klaim',
  success: 'Berhasil',
  rejected: 'Ditolak',
  awaiting_sync: 'Menunggu sinkronisasi',
};

export const LEDGER_LABEL: Record<string, string> = {
  deposit: 'Setoran botol',
  claim: 'Klaim sesi tanpa aplikasi',
  admin_adjustment: 'Penyesuaian admin',
  redeem: 'Penukaran poin',
  redeem_refund: 'Pengembalian poin',
};

const rp = new Intl.NumberFormat('id-ID');
export const fmtRp = (n: number | null | undefined) => `Rp${rp.format(Math.round(Number(n ?? 0)))}`;

export const REDEEM_STATUS: Record<string, { label: string; tone: 'gold' | 'green' | 'red' }> = {
  processing: { label: 'Diproses', tone: 'gold' },
  completed: { label: 'Selesai', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
};

/** Menyamarkan tujuan (nomor HP / email) di layar: 0812****7890, al***@mail.com. */
export function maskTarget(t: string): string {
  if (t.includes('@')) { const [u, d] = t.split('@'); return `${u.slice(0, 2)}***@${d}`; }
  return t.length > 8 ? `${t.slice(0, 4)}****${t.slice(-4)}` : t;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
export const fmtDistance = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${fmtDec(km)} km`);
