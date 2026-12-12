/**
 * DATA CONTOH untuk build "Pratinjau UI" (EXPO_PUBLIC_UI_PREVIEW=1, dipakai untuk versi web demo UI/UX).
 * Semua isi di sini rekaan untuk memperlihatkan tampilan, BUKAN transaksi nyata, dan tidak pernah
 * ikut di build produksi yang memakai server. Poin tetap dihitung dengan rumus server yang sama
 * (supabase/functions/_shared/points.ts) agar rincian di layar konsisten.
 */
import { evaluateDeposit, type ProductInfo } from '@shared/points';

export const PREVIEW_USER_ID = '00000000-0000-4000-8000-00000000c0de';

const now = Date.now();
const ago = (min: number) => new Date(now - min * 60000).toISOString();
let seq = 1;
export const uid = (p: string) => `${p}-${(seq++).toString(16).padStart(4, '0')}-preview`;

export const products: (ProductInfo & { id: string; barcode: string; product_name: string; active_status: boolean; created_at: string })[] = [
  { id: 'prod-1', barcode: '8990000000017', product_name: 'Air mineral 600 ml (contoh)', material: 'PET', volume_ml: 600, empty_weight_g: 16.4, active_status: true, created_at: ago(9000) },
  { id: 'prod-2', barcode: '8990000000024', product_name: 'Air mineral 330 ml (contoh)', material: 'PET', volume_ml: 330, empty_weight_g: 14, active_status: true, created_at: ago(9000) },
  { id: 'prod-3', barcode: '8990000000031', product_name: 'Teh botol 1,5 L (contoh)', material: 'PET', volume_ml: 1500, empty_weight_g: 35, active_status: true, created_at: ago(9000) },
  { id: 'prod-4', barcode: '8990000000048', product_name: 'Susu HDPE 1 L (contoh)', material: 'HDPE', volume_ml: 1000, empty_weight_g: 38, active_status: false, created_at: ago(9000) },
];

export const machines = [
  { id: 'mch-1', machine_code: 'WST-SBY-0001', machine_name: 'Mesin Contoh A · Kampus', location: 'Surabaya Timur (contoh)', latitude: -7.2819, longitude: 112.7950, online_status: 'online', last_seen_at: ago(0.3), fill_percentage: 42, operational_status: 'active', firmware_version: '1.0.0', is_online: true, created_at: ago(20000) },
  { id: 'mch-2', machine_code: 'WST-SBY-0002', machine_name: 'Mesin Contoh B · Mall', location: 'Surabaya Barat (contoh)', latitude: -7.2900, longitude: 112.6760, online_status: 'online', last_seen_at: ago(0.5), fill_percentage: 96, operational_status: 'full', firmware_version: '1.0.0', is_online: true, created_at: ago(20000) },
  { id: 'mch-3', machine_code: 'WST-SBY-0003', machine_name: 'Mesin Contoh C · Stasiun', location: 'Surabaya Pusat (contoh)', latitude: -7.2650, longitude: 112.7520, online_status: 'offline', last_seen_at: ago(300), fill_percentage: 18, operational_status: 'active', firmware_version: '0.9.2', is_online: false, created_at: ago(20000) },
  { id: 'mch-4', machine_code: 'WST-SBY-0004', machine_name: 'Mesin Contoh D · Apartemen', location: 'Surabaya Selatan (contoh)', latitude: -7.3200, longitude: 112.7350, online_status: 'online', last_seen_at: ago(0.2), fill_percentage: 61, operational_status: 'maintenance', firmware_version: '1.0.0', is_online: true, created_at: ago(20000) },
];

export const campaigns = [
  { id: 'cmp-1', campaign_name: 'Pekan Bumi (contoh)', multiplier: 1.5, start_date: ago(60 * 24 * 2), end_date: new Date(now + 5 * 86400000).toISOString(), active_status: true, created_by: PREVIEW_USER_ID, created_at: ago(60 * 24 * 3) },
  { id: 'cmp-2', campaign_name: 'Kampanye lama (contoh)', multiplier: 2, start_date: ago(60 * 24 * 60), end_date: ago(60 * 24 * 45), active_status: false, created_by: PREVIEW_USER_ID, created_at: ago(60 * 24 * 61) },
];

export const profiles = [
  { id: PREVIEW_USER_ID, full_name: 'Alya Putri', username: 'alya', email: 'alya@contoh.id', avatar_url: null as string | null, notify_push: true, created_at: ago(60 * 24 * 95) },
  { id: 'usr-2', full_name: 'Bima Santoso', username: 'bima', email: 'bima@contoh.id', avatar_url: null, notify_push: true, created_at: ago(60 * 24 * 12) },
  { id: 'usr-3', full_name: 'Citra Lestari', username: null, email: 'citra@contoh.id', avatar_url: null, notify_push: false, created_at: ago(60 * 24 * 4) },
  { id: 'usr-4', full_name: 'Dimas Pratama', username: 'dimas', email: 'dimas@contoh.id', avatar_url: null, notify_push: true, created_at: ago(60 * 24 * 20) },
  { id: 'usr-5', full_name: 'Eka', username: null, email: 'eka@contoh.id', avatar_url: null, notify_push: true, created_at: ago(60 * 24 * 8) },
].map((p) => ({ ...p, show_on_leaderboard: true }));

export const wallets: any[] = [
  { user_id: PREVIEW_USER_ID, balance: 0, total_earned: 0, total_spent: 0, total_bottles: 0, total_weight_g: 0, updated_at: ago(1) },
  // Pengguna contoh lain mulai dari nol; saldonya terisi dari setoran contoh di bawah (untuk papan peringkat).
  ...['usr-2', 'usr-3', 'usr-4', 'usr-5'].map((user_id) => ({ user_id, balance: 0, total_earned: 0, total_spent: 0, total_bottles: 0, total_weight_g: 0, updated_at: ago(900) })),
];

export const sessions: any[] = [];
export const deposits: any[] = [];
export const ledger: any[] = [];
export const audit: any[] = [
  { id: 'aud-1', admin_id: PREVIEW_USER_ID, action: 'insert', target_table: 'campaigns', target_user: null, points_change: null, reason: 'Kampanye Pekan Bumi dibuat (contoh)', created_at: ago(60 * 24 * 3) },
  { id: 'aud-2', admin_id: PREVIEW_USER_ID, action: 'update', target_table: 'machines', target_user: null, points_change: null, reason: 'Status WST-SBY-0004 → perawatan (contoh)', created_at: ago(60 * 5) },
];

export interface BottleSpec { weight_g: number | null; volume_ml: number | null; barcode_read: boolean; product?: string; material?: 'PET' | 'HDPE' | 'OTHER'; metal?: boolean }

/** Mencatat satu setoran contoh, memakai rumus poin server, dan memperbarui sesi + wallet + ledger. */
export function addDeposit(session: any, b: BottleSpec, createdAt: string, multiplier = 1) {
  const prod = b.product ? products.find((p) => p.id === b.product) ?? null : null;
  const ev = evaluateDeposit({
    weight_g: b.weight_g, volume_ml: b.volume_ml, barcode_read: b.barcode_read, material: b.material ?? prod?.material ?? 'PET',
    metal_detected: !!b.metal, device_accepted: !b.metal, device_rejection_code: b.metal ? 'METAL' : null, product: prod, campaign_multiplier: multiplier,
  });
  const m = machines.find((x) => x.id === session.machine_id)!;
  const d = {
    id: uid('dep'), local_id: uid('L'), session_id: session.id, user_id: session.user_id, machine_id: session.machine_id,
    barcode: b.barcode_read ? prod?.barcode ?? null : null, product_id: b.barcode_read ? prod?.id ?? null : null,
    material: ev.material, volume_ml: ev.volume_ml ?? b.volume_ml, weight_g: b.weight_g, weight_used_g: ev.weight_used_g, diameter_mm: null,
    barcode_read: b.barcode_read, barcode_factor: ev.barcode_factor, campaign_multiplier: ev.campaign_multiplier, metal_detected: !!b.metal,
    accepted: ev.accepted, rejection_code: ev.rejection_code, rejection_reason: ev.rejection_reason, points: ev.points,
    status: ev.accepted ? 'success' : 'rejected', flagged: ev.flagged, flag_reason: ev.flag_reason, measured_at: createdAt, created_at: createdAt,
    machines: { machine_name: m.machine_name, machine_code: m.machine_code, location: m.location },
    products: b.barcode_read && prod ? { product_name: prod.product_name } : null,
  };
  deposits.push(d);
  session.last_activity_at = createdAt;
  if (ev.accepted) {
    session.total_bottles += 1; session.total_weight += Number(ev.weight_used_g ?? 0); session.total_volume += Number(ev.volume_ml ?? 0); session.total_points += ev.points;
    const w = wallets.find((x) => x.user_id === session.user_id);
    if (w) {
      w.balance += ev.points; w.total_earned += ev.points; w.total_bottles += 1; w.total_weight_g += Number(ev.weight_used_g ?? 0); w.updated_at = createdAt;
      ledger.push({ id: uid('led'), user_id: w.user_id, transaction_type: 'deposit', reference_id: d.id, points_change: ev.points, balance_after: w.balance, note: `Setoran di ${m.machine_code}`, created_at: createdAt });
    }
  } else session.total_rejected += 1;
  return d;
}

export function newSession(machineId: string, minutesAgo: number, status: string, origin: 'app' | 'anonymous' = 'app') {
  const s = {
    id: uid('ses'), user_id: origin === 'app' ? PREVIEW_USER_ID : null, machine_id: machineId, origin, session_status: status,
    started_at: ago(minutesAgo), activated_at: ago(minutesAgo - 0.1), ended_at: status === 'ended' ? ago(minutesAgo - 4) : null,
    end_reason: status === 'ended' ? 'user' : null, last_activity_at: ago(minutesAgo), total_bottles: 0, total_rejected: 0,
    total_weight: 0, total_volume: 0, total_points: 0,
    machines: { machine_name: machines.find((m) => m.id === machineId)!.machine_name },
  };
  sessions.push(s);
  return s;
}

// Riwayat contoh: dua sesi lama (test table dari spesifikasi poin).
(() => {
  // Setoran lama di bulan-bulan sebelumnya, supaya riwayat & papan peringkat "bulan ini" vs "semua" terlihat bedanya.
  const old2 = newSession('mch-3', 60 * 24 * 68, 'ended');
  addDeposit(old2, { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 24 * 68 - 1));
  addDeposit(old2, { weight_g: 35, volume_ml: 1500, barcode_read: true, product: 'prod-3' }, ago(60 * 24 * 68 - 2));
  const old1 = newSession('mch-1', 60 * 24 * 38, 'ended');
  addDeposit(old1, { weight_g: 14, volume_ml: 330, barcode_read: true, product: 'prod-2' }, ago(60 * 24 * 38 - 1));
  addDeposit(old1, { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 24 * 38 - 2));
  addDeposit(old1, { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 24 * 38 - 3));

  const s1 = newSession('mch-1', 60 * 24 * 3, 'ended');
  addDeposit(s1, { weight_g: 14, volume_ml: 330, barcode_read: true, product: 'prod-2' }, ago(60 * 24 * 3 - 1));
  addDeposit(s1, { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 24 * 3 - 2));
  addDeposit(s1, { weight_g: 14, volume_ml: 600, barcode_read: false }, ago(60 * 24 * 3 - 3));
  const s2 = newSession('mch-2', 60 * 5, 'ended');
  addDeposit(s2, { weight_g: 35, volume_ml: 1500, barcode_read: true, product: 'prod-3' }, ago(60 * 5 - 1));
  addDeposit(s2, { weight_g: 520, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 5 - 2)); // botol berisi → 0
  addDeposit(s2, { weight_g: 15, volume_ml: 330, barcode_read: false, material: 'OTHER', metal: true }, ago(60 * 5 - 3)); // kaleng → ditolak
  addDeposit(s2, { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(60 * 5 - 4), 1.5);

  // Setoran pengguna contoh lain (bulan ini), supaya papan peringkat & rekap komunitas di pratinjau berisi.
  const others: [string, string, number, number][] = [['usr-2', 'mch-1', 9, 60 * 24 * 1], ['usr-4', 'mch-4', 7, 60 * 24 * 2], ['usr-3', 'mch-2', 2, 60 * 30], ['usr-5', 'mch-1', 1, 60 * 8]];
  for (const [user, mch, n, minAgo] of others) {
    const s = newSession(mch, minAgo, 'ended');
    s.user_id = user;
    for (let k = 0; k < n; k++) {
      addDeposit(s, k % 3 === 2 ? { weight_g: 14, volume_ml: 330, barcode_read: true, product: 'prod-2' } : { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' }, ago(minAgo - 1 - k));
    }
  }
})();

/** Botol yang "dimasukkan" satu per satu saat pratinjau sesi aktif berjalan. */
export const LIVE_SCRIPT: BottleSpec[] = [
  { weight_g: 16.4, volume_ml: 600, barcode_read: true, product: 'prod-1' },
  { weight_g: 14, volume_ml: 330, barcode_read: true, product: 'prod-2' },
  { weight_g: 14, volume_ml: 600, barcode_read: false },
  { weight_g: 15, volume_ml: 330, barcode_read: false, material: 'OTHER', metal: true },
  { weight_g: 35, volume_ml: 1500, barcode_read: true, product: 'prod-3' },
];

// ---------- Katalog & penukaran poin (contoh, sama dengan supabase/seed.sql) ----------
type RW = [string, string, number, string];
const EW: RW[] = [['DANA', '#118EEA', 1, 'phone'], ['GoPay', '#00AED6', 2, 'phone'], ['OVO', '#4C3494', 3, 'phone'], ['ShopeePay', '#EE4D2D', 4, 'phone'], ['LinkAja', '#E82529', 5, 'phone']];
const VC: RW[] = [['Shopee', '#EE4D2D', 1, 'email'], ['Tokopedia', '#42B549', 2, 'email'], ['Lazada', '#1A1AA6', 3, 'email'], ['Alfamart', '#D7141A', 4, 'email'], ['Indomaret', '#0061AA', 5, 'email']];
const NOMINAL: Record<string, number[]> = {
  DANA: [10000, 25000, 50000], GoPay: [10000, 25000, 50000], OVO: [10000, 25000], ShopeePay: [10000, 25000], LinkAja: [10000],
  Shopee: [25000, 50000], Tokopedia: [25000, 50000], Lazada: [50000, 100000], Alfamart: [25000], Indomaret: [25000],
};
export const rewards: any[] = [];
for (const [cat, list] of [['ewallet', EW], ['voucher', VC]] as const) {
  for (const [provider, color, sort, kind] of list) {
    for (const n of NOMINAL[provider]) {
      rewards.push({
        id: uid('rwd'), category: cat, provider, title: `${cat === 'ewallet' ? 'Saldo' : 'Voucher'} ${provider} Rp${n.toLocaleString('id-ID')}`,
        nominal_rp: n, cost_points: n, target_kind: kind, brand_color: color, image_url: null, stock: null, active_status: true, sort_order: sort,
        description: cat === 'ewallet' ? `Saldo dikirim ke akun ${provider} dengan nomor HP yang kamu masukkan.` : 'Kode voucher dikirim ke email kamu.',
        created_at: ago(60 * 24 * 10),
      });
    }
  }
}
// Hadiah lain (sama dengan seed.sql). Di pratinjau donasi diaktifkan agar alurnya bisa dicoba; mitranya masih contoh.
for (const [provider, color, sort, kind, desc] of [
  ['Pulsa', '#2F80ED', 1, 'phone', 'Pulsa dikirim ke nomor HP yang kamu masukkan (semua operator).'],
  ['Donasi Lingkungan', '#2FB866', 2, 'email', 'Poinmu disalurkan sebagai donasi ke program lingkungan mitra WasteUp (mitra contoh). Bukti donasi dikirim ke email kamu.'],
] as const) {
  for (const n of [10000, 25000]) {
    rewards.push({
      id: uid('rwd'), category: 'other', provider, title: `${provider} Rp${n.toLocaleString('id-ID')}`,
      nominal_rp: n, cost_points: n, target_kind: kind, brand_color: color, image_url: null, stock: null, active_status: true, sort_order: sort,
      description: desc, created_at: ago(60 * 24 * 10),
    });
  }
}
export const redemptions: any[] = [];

/** Menambah/mengurangi saldo contoh lewat ledger (sama seperti _ledger_apply di server). */
export function ledgerApply(userId: string, type: string, ref: string, delta: number, note: string, at = new Date().toISOString()) {
  const w = wallets.find((x) => x.user_id === userId)!;
  if (w.balance + delta < 0) throw new Error('saldo tidak boleh negatif');
  w.balance += delta;
  if (delta > 0) w.total_earned += delta; else w.total_spent -= delta;
  w.updated_at = at;
  ledger.push({ id: uid('led'), user_id: userId, transaction_type: type, reference_id: ref, points_change: delta, balance_after: w.balance, note, created_at: at });
  return w.balance;
}

// Saldo contoh agar alur penukaran bisa dicoba di pratinjau, plus satu penukaran yang sudah selesai.
(() => {
  ledgerApply(PREVIEW_USER_ID, 'admin_adjustment', uid('adj'), 60000, 'Saldo contoh untuk mencoba penukaran (pratinjau)', ago(60 * 24 * 2.5));
  const r = rewards.find((x) => x.provider === 'GoPay' && x.nominal_rp === 10000);
  const id = uid('rdm');
  redemptions.push({
    id, user_id: PREVIEW_USER_ID, reward_id: r.id, points: r.cost_points, target: '081234567890', status: 'completed',
    voucher_code: null, admin_note: 'Saldo sudah dikirim (contoh)', processed_at: ago(60 * 24 * 1.8), created_at: ago(60 * 24 * 2),
    reward_snapshot: { category: r.category, provider: r.provider, title: r.title, nominal_rp: r.nominal_rp, cost_points: r.cost_points, brand_color: r.brand_color, target_kind: r.target_kind },
  });
  ledgerApply(PREVIEW_USER_ID, 'redeem', id, -r.cost_points, `Penukaran: ${r.title}`, ago(60 * 24 * 2));
})();

// Data contoh dibuat tidak berurutan waktu: hitung ulang "saldo setelah" per baris ledger secara kronologis.
(() => {
  let bal = 0;
  ledger.filter((l) => l.user_id === PREVIEW_USER_ID).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .forEach((l) => { bal += l.points_change; l.balance_after = bal; });
})();

// Penjemputan contoh (Waste Pickup): satu yang sudah READY agar riwayat & layar Screen 03 bisa dilihat.
export const pickups: any[] = [];
let pickupSeq = 1;
export function nextPickupCode(at = new Date()) {
  const d = new Date(at.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '');
  return `WP-${d}${String(pickupSeq++).padStart(4, '0')}`;
}
(() => {
  const created = ago(60 * 24 * 3);
  pickups.push({
    id: uid('pck'), code: nextPickupCode(new Date(created)), user_id: PREVIEW_USER_ID,
    address: 'Jl. Contoh Raya No. 12, Surabaya (contoh)', address_note: 'pagar hijau', phone: '081234567890', time_slot: 'morning',
    status: 'ready', officer_name: 'Budi (contoh)', verified_weight_kg: 8.4,
    officer_note: 'Botol bersih, sudah dipilah (contoh)', cancel_reason: null, cancelled_by: null,
    assigned_at: ago(60 * 24 * 2.5), picked_up_at: ago(60 * 24 * 2), cancelled_at: null, created_at: created, updated_at: ago(60 * 24 * 2),
  });
})();
