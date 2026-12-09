/**
 * Pengganti klien Supabase untuk build "Pratinjau UI" (web demo UI/UX). Membaca/menulis DATA CONTOH di memori
 * (src/lib/preview/data.ts); tidak ada jaringan, tidak ada server, semua hilang saat halaman dimuat ulang.
 * Hanya mendukung bagian API yang dipakai layar-layar aplikasi.
 */
import { parseWasteUpQr } from '@shared/qrformat';
import * as D from './data';

type Row = Record<string, any>;
type Handler = { table: string; cb: (payload: any) => void };

const tables: Record<string, Row[]> = {
  profiles: D.profiles, wallets: D.wallets, machines: D.machines, machine_map: D.machines, sessions: D.sessions,
  deposits: D.deposits, point_ledger: D.ledger, campaigns: D.campaigns, products: D.products, admin_audit_log: D.audit,
  rewards: D.rewards, redemptions: D.redemptions, pickup_requests: D.pickups,
};
const userScoped = new Set(['wallets', 'sessions', 'deposits', 'point_ledger', 'redemptions', 'pickup_requests']);

// ---------- realtime tiruan ----------
const channels = new Set<{ handlers: Handler[] }>();
export function emit(table: string, row?: Row) {
  for (const ch of channels) for (const h of ch.handlers) if (h.table === table) h.cb({ new: row ?? {}, eventType: 'UPDATE' });
}

// ---------- auth tiruan ----------
let session: any = null;
const authListeners = new Set<(e: string, s: any) => void>();
function makeSession(email: string) {
  const p = D.profiles.find((x) => x.id === D.PREVIEW_USER_ID)!;
  if (email && !email.endsWith('@contoh.id')) p.email = email;
  return { access_token: 'preview', user: { id: D.PREVIEW_USER_ID, email: p.email } };
}
function setSession(s: any, ev: string) { session = s; authListeners.forEach((l) => l(ev, s)); }

const blobs = new Map<string, string>();

// ---------- query builder ----------
class Query implements PromiseLike<{ data: any; error: any; count?: number }> {
  private filters: ((r: Row) => boolean)[] = [];
  private sort: { col: string; asc: boolean }[] = [];
  private from = 0; private to = Infinity;
  private mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: any; private one: 'maybe' | 'single' | null = null;
  constructor(private table: string) {}
  select(_cols?: string) { return this; }
  insert(v: any) { this.mode = 'insert'; this.payload = v; return this; }
  update(v: any) { this.mode = 'update'; this.payload = v; return this; }
  upsert(v: any) { this.mode = 'insert'; this.payload = v; return this; }
  delete() { this.mode = 'delete'; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
  in(c: string, v: any[]) { this.filters.push((r) => v.includes(r[c])); return this; }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this; }
  gt(c: string, v: any) { this.filters.push((r) => r[c] > v); return this; }
  lt(c: string, v: any) { this.filters.push((r) => r[c] < v); return this; }
  is(c: string, v: any) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  ilike(c: string, v: string) { const re = likeRe(v); this.filters.push((r) => re.test(String(r[c] ?? ''))); return this; }
  or(expr: string) {
    const parts = expr.split(',').map((p) => p.split('.ilike.'));
    this.filters.push((r) => parts.some(([c, v]) => likeRe(v ?? '').test(String(r[c] ?? ''))));
    return this;
  }
  order(col: string, o?: { ascending?: boolean }) { this.sort.push({ col, asc: o?.ascending ?? true }); return this; }
  limit(n: number) { this.to = this.from + n - 1; return this; }
  range(a: number, b: number) { this.from = a; this.to = b; return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  single() { this.one = 'single'; return this; }

  private run() {
    const t = tables[this.table];
    if (!t) return { data: null, error: { message: `Tabel ${this.table} tidak ada di pratinjau` } };
    if (this.mode === 'insert') {
      const rows = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((r: Row) => ({ id: D.uid(this.table), created_at: new Date().toISOString(), active_status: true, ...r }));
      t.push(...rows);
      return { data: this.one ? rows[0] : rows, error: null };
    }
    let rows = t.filter((r) => (!userScoped.has(this.table) || !r.user_id || r.user_id === D.PREVIEW_USER_ID) && this.filters.every((f) => f(r)));
    if (this.mode === 'update') { rows.forEach((r) => Object.assign(r, this.payload)); this.table === 'wallets' || emit(this.table); return { data: rows, error: null }; }
    if (this.mode === 'delete') { rows.forEach((r) => t.splice(t.indexOf(r), 1)); return { data: rows, error: null }; }
    for (const s of [...this.sort].reverse()) rows = [...rows].sort((a, b) => (a[s.col] > b[s.col] ? 1 : a[s.col] < b[s.col] ? -1 : 0) * (s.asc ? 1 : -1));
    rows = rows.slice(this.from, this.to === Infinity ? undefined : this.to + 1).map((r) => ({ ...r }));
    if (this.one) return { data: rows[0] ?? null, error: null };
    return { data: rows, error: null, count: rows.length };
  }
  then<A = any, B = never>(ok?: ((v: any) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return new Promise((r) => setTimeout(r, 120)).then(() => this.run()).then(ok, bad);
  }
}
function likeRe(v: string) { return new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i'); }

// ---------- rpc ----------
async function rpc(name: string, args: any = {}) {
  await new Promise((r) => setTimeout(r, 150));
  switch (name) {
    case 'is_admin': return { data: true, error: null }; // pratinjau menampilkan panel admin agar UI-nya bisa dilihat
    case 'admin_overview': {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      return {
        data: {
          users: D.profiles.length, machines: D.machines.length, machines_online: D.machines.filter((m) => m.is_online).length,
          machines_full: D.machines.filter((m) => m.operational_status === 'full').length,
          deposits_today: D.deposits.filter((d) => new Date(d.created_at) >= today).length,
          deposits_total: D.deposits.filter((d) => d.accepted).length, flagged: D.deposits.filter((d) => d.flagged).length,
          points_circulating: D.wallets.reduce((a, w) => a + w.balance, 0), points_issued: D.wallets.reduce((a, w) => a + w.total_earned, 0),
        }, error: null,
      };
    }
    case 'admin_adjust_points': {
      const w = D.wallets.find((x) => x.user_id === args.p_user);
      if (!w) return { data: null, error: { message: 'Pengguna tidak ditemukan' } };
      if (w.balance + args.p_delta < 0) return { data: null, error: { message: 'Saldo tidak boleh negatif' } };
      w.balance += args.p_delta; if (args.p_delta > 0) w.total_earned += args.p_delta; else w.total_spent -= args.p_delta;
      const at = new Date().toISOString();
      D.ledger.push({ id: D.uid('led'), user_id: w.user_id, transaction_type: 'admin_adjustment', reference_id: D.uid('adj'), points_change: args.p_delta, balance_after: w.balance, note: args.p_reason, created_at: at });
      D.audit.push({ id: D.uid('aud'), admin_id: D.PREVIEW_USER_ID, action: 'adjust_points', target_table: 'wallets', target_user: w.user_id, points_change: args.p_delta, reason: args.p_reason, created_at: at });
      if (w.user_id === D.PREVIEW_USER_ID) emit('wallets', w);
      return { data: { balance_after: w.balance }, error: null };
    }
    case 'redeem_reward': {
      // Aturan sama dengan public.redeem_reward di server (validasi, antrean maks. 3, potong poin lewat ledger).
      const r = D.rewards.find((x) => x.id === args.p_reward_id);
      if (!r || !r.active_status) return { data: { ok: false, code: 'REWARD_UNAVAILABLE', message: 'Hadiah ini sedang tidak tersedia.' }, error: null };
      let t = String(args.p_target ?? '').trim();
      if (r.target_kind === 'phone') {
        t = t.replace(/[\s-]/g, '').replace(/^\+62/, '0').replace(/^62/, '0');
        if (!/^08[0-9]{8,11}$/.test(t)) return { data: { ok: false, code: 'INVALID_TARGET', message: 'Nomor HP tidak valid. Contoh: 081234567890.' }, error: null };
      } else {
        t = t.toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) return { data: { ok: false, code: 'INVALID_TARGET', message: 'Email tidak valid.' }, error: null };
      }
      if (D.redemptions.filter((x) => x.user_id === D.PREVIEW_USER_ID && x.status === 'processing').length >= 3)
        return { data: { ok: false, code: 'TOO_MANY_PENDING', message: 'Masih ada 3 penukaran yang sedang diproses. Tunggu sampai selesai.' }, error: null };
      const w = D.wallets.find((x) => x.user_id === D.PREVIEW_USER_ID)!;
      if (w.balance < r.cost_points) return { data: { ok: false, code: 'INSUFFICIENT_POINTS', message: 'Poin kamu belum cukup.', balance: w.balance, needed: r.cost_points }, error: null };
      const id = D.uid('rdm');
      D.redemptions.push({
        id, user_id: D.PREVIEW_USER_ID, reward_id: r.id, points: r.cost_points, target: t, status: 'processing', voucher_code: null, admin_note: null,
        processed_at: null, created_at: new Date().toISOString(),
        reward_snapshot: { category: r.category, provider: r.provider, title: r.title, nominal_rp: r.nominal_rp, cost_points: r.cost_points, brand_color: r.brand_color, target_kind: r.target_kind },
      });
      const after = D.ledgerApply(D.PREVIEW_USER_ID, 'redeem', id, -r.cost_points, `Penukaran: ${r.title}`);
      emit('wallets', w); emit('redemptions');
      return { data: { ok: true, redemption_id: id, status: 'processing', points: r.cost_points, balance_after: after }, error: null };
    }
    case 'admin_complete_redemption': {
      const x = D.redemptions.find((y) => y.id === args.p_id);
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penukaran tidak ditemukan.' }, error: null };
      if (x.status !== 'processing') return { data: { ok: false, code: 'ALREADY_PROCESSED', message: 'Penukaran ini sudah diproses.' }, error: null };
      Object.assign(x, { status: 'completed', voucher_code: args.p_code?.trim() || null, admin_note: args.p_note?.trim() || null, processed_at: new Date().toISOString() });
      emit('redemptions');
      return { data: { ok: true }, error: null };
    }
    case 'admin_reject_redemption': {
      const x = D.redemptions.find((y) => y.id === args.p_id);
      if (String(args.p_reason ?? '').trim().length < 10) return { data: { ok: false, code: 'REASON_REQUIRED', message: 'Alasan wajib diisi (minimal 10 karakter).' }, error: null };
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penukaran tidak ditemukan.' }, error: null };
      if (x.status !== 'processing') return { data: { ok: false, code: 'ALREADY_PROCESSED', message: 'Penukaran ini sudah diproses.' }, error: null };
      Object.assign(x, { status: 'rejected', admin_note: args.p_reason.trim(), processed_at: new Date().toISOString() });
      const after = D.ledgerApply(x.user_id, 'redeem_refund', x.id, x.points, `Pengembalian poin: ${args.p_reason.trim()}`);
      const w = D.wallets.find((y) => y.user_id === x.user_id)!; w.total_earned -= x.points; w.total_spent = Math.max(0, w.total_spent - x.points);
      emit('wallets', w); emit('redemptions');
      return { data: { ok: true, balance_after: after }, error: null };
    }
    // ----- Waste Pickup: aturan sama dengan supabase/migrations/20261209030000_pickups.sql -----
    case 'create_pickup_request': {
      const no = (code: string, message: string) => ({ data: { ok: false, code, message }, error: null });
      const w = Math.round(Number(args.p_est_weight_kg ?? 0) * 10) / 10;
      const addr = String(args.p_address ?? '').trim();
      const note = String(args.p_address_note ?? '').trim() || null;
      const phone = String(args.p_phone ?? '').trim().replace(/[\s-]/g, '').replace(/^\+62/, '0').replace(/^62/, '0');
      if (!['plastic_bottle', 'paper'].includes(args.p_category)) return no('INVALID_CATEGORY', 'Pilih kategori sampah.');
      if (!(w >= 1 && w <= 100)) return no('INVALID_WEIGHT', 'Perkiraan berat harus 1–100 kg.');
      if (addr.length < 10 || addr.length > 200) return no('INVALID_ADDRESS', 'Tulis alamat lengkap (minimal 10 karakter).');
      if (note && note.length > 120) return no('INVALID_ADDRESS', 'Patokan alamat maksimal 120 karakter.');
      if (!/^08[0-9]{8,11}$/.test(phone)) return no('INVALID_PHONE', 'Nomor HP tidak valid. Contoh: 081234567890.');
      if (!['morning', 'afternoon'].includes(args.p_time_slot)) return no('INVALID_SLOT', 'Pilih waktu penjemputan.');
      if (D.pickups.filter((x) => x.user_id === D.PREVIEW_USER_ID && (x.status === 'waiting' || x.status === 'assigned')).length >= 2)
        return no('TOO_MANY_ACTIVE', 'Masih ada 2 penjemputan yang belum selesai. Tunggu sampai dijemput dulu.');
      const at = new Date().toISOString();
      const id = D.uid('pck');
      const code = D.nextPickupCode();
      D.pickups.push({
        id, code, user_id: D.PREVIEW_USER_ID, category: args.p_category, est_weight_kg: w, address: addr, address_note: note, phone,
        time_slot: args.p_time_slot, status: 'waiting', officer_name: null, verified_weight_kg: null, verified_category: null, officer_note: null,
        cancel_reason: null, cancelled_by: null, assigned_at: null, picked_up_at: null, cancelled_at: null, created_at: at, updated_at: at,
      });
      emit('pickup_requests');
      return { data: { ok: true, pickup_id: id, code, status: 'waiting' }, error: null };
    }
    case 'cancel_pickup_request': {
      const x = D.pickups.find((y) => y.id === args.p_id && y.user_id === D.PREVIEW_USER_ID);
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penjemputan tidak ditemukan.' }, error: null };
      if (x.status !== 'waiting') return { data: { ok: false, code: 'CANNOT_CANCEL', message: x.status === 'assigned' ? 'Petugas sudah ditugaskan. Hubungi bantuan untuk membatalkan.' : 'Penjemputan ini tidak bisa dibatalkan lagi.' }, error: null };
      const at = new Date().toISOString();
      Object.assign(x, { status: 'cancelled', cancelled_by: 'user', cancelled_at: at, updated_at: at, cancel_reason: String(args.p_reason ?? '').trim() || null });
      emit('pickup_requests');
      return { data: { ok: true, status: 'cancelled' }, error: null };
    }
    case 'admin_assign_pickup': {
      const off = String(args.p_officer ?? '').trim();
      if (off.length < 3 || off.length > 60) return { data: { ok: false, code: 'OFFICER_REQUIRED', message: 'Nama petugas wajib diisi (3–60 karakter).' }, error: null };
      const x = D.pickups.find((y) => y.id === args.p_id);
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penjemputan tidak ditemukan.' }, error: null };
      if (x.status !== 'waiting' && x.status !== 'assigned') return { data: { ok: false, code: 'ALREADY_PROCESSED', message: 'Penjemputan ini sudah selesai atau dibatalkan.' }, error: null };
      const at = new Date().toISOString();
      Object.assign(x, { status: 'assigned', officer_name: off, assigned_at: x.assigned_at ?? at, updated_at: at });
      D.audit.push({ id: D.uid('aud'), admin_id: D.PREVIEW_USER_ID, action: 'assign_pickup', target_table: 'pickup_requests', target_id: x.id, target_user: x.user_id, reason: `petugas: ${off}`, created_at: at });
      emit('pickup_requests');
      return { data: { ok: true, status: 'assigned' }, error: null };
    }
    case 'admin_complete_pickup': {
      const w = Math.round(Number(args.p_weight_kg ?? 0) * 100) / 100;
      if (!(w > 0 && w <= 500)) return { data: { ok: false, code: 'INVALID_WEIGHT', message: 'Berat hasil timbang harus 0,01–500 kg.' }, error: null };
      if (!['plastic_bottle', 'paper'].includes(args.p_category)) return { data: { ok: false, code: 'INVALID_CATEGORY', message: 'Pilih kategori hasil verifikasi.' }, error: null };
      const x = D.pickups.find((y) => y.id === args.p_id);
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penjemputan tidak ditemukan.' }, error: null };
      if (x.status !== 'assigned') return { data: { ok: false, code: 'NOT_ASSIGNED', message: x.status === 'waiting' ? 'Tugaskan petugas dulu sebelum verifikasi.' : 'Penjemputan ini sudah selesai atau dibatalkan.' }, error: null };
      const at = new Date().toISOString();
      Object.assign(x, { status: 'ready', verified_weight_kg: w, verified_category: args.p_category, officer_note: String(args.p_note ?? '').trim() || null, picked_up_at: at, updated_at: at });
      D.audit.push({ id: D.uid('aud'), admin_id: D.PREVIEW_USER_ID, action: 'complete_pickup', target_table: 'pickup_requests', target_id: x.id, target_user: x.user_id, reason: 'verifikasi lapangan', created_at: at });
      emit('pickup_requests');
      return { data: { ok: true, status: 'ready', verified_weight_kg: w }, error: null };
    }
    case 'admin_cancel_pickup': {
      const reason = String(args.p_reason ?? '').trim();
      if (reason.length < 10) return { data: { ok: false, code: 'REASON_REQUIRED', message: 'Alasan wajib diisi (minimal 10 karakter).' }, error: null };
      const x = D.pickups.find((y) => y.id === args.p_id);
      if (!x) return { data: { ok: false, code: 'NOT_FOUND', message: 'Penjemputan tidak ditemukan.' }, error: null };
      if (x.status !== 'waiting' && x.status !== 'assigned') return { data: { ok: false, code: 'ALREADY_PROCESSED', message: 'Penjemputan ini sudah selesai atau dibatalkan.' }, error: null };
      const at = new Date().toISOString();
      Object.assign(x, { status: 'cancelled', cancelled_by: 'admin', cancelled_at: at, cancel_reason: reason.slice(0, 300), updated_at: at });
      D.audit.push({ id: D.uid('aud'), admin_id: D.PREVIEW_USER_ID, action: 'cancel_pickup', target_table: 'pickup_requests', target_id: x.id, target_user: x.user_id, reason, created_at: at });
      emit('pickup_requests');
      return { data: { ok: true, status: 'cancelled' }, error: null };
    }
    default: return { data: null, error: { message: `Fungsi ${name} tidak tersedia di pratinjau` } };
  }
}

export const previewClient: any = {
  from: (t: string) => new Query(t),
  rpc,
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session?.user ?? null }, error: null }),
    signInWithPassword: async ({ email }: { email: string }) => { await new Promise((r) => setTimeout(r, 400)); setSession(makeSession(email), 'SIGNED_IN'); return { data: { session }, error: null }; },
    signUp: async ({ email, options }: any) => {
      await new Promise((r) => setTimeout(r, 400));
      const p = D.profiles.find((x) => x.id === D.PREVIEW_USER_ID)!;
      if (options?.data?.full_name) p.full_name = options.data.full_name;
      setSession(makeSession(email), 'SIGNED_IN');
      return { data: { session, user: session.user }, error: null };
    },
    signOut: async () => { setSession(null, 'SIGNED_OUT'); return { error: null }; },
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    onAuthStateChange: (cb: (e: string, s: any) => void) => { authListeners.add(cb); return { data: { subscription: { unsubscribe: () => authListeners.delete(cb) } } }; },
    startAutoRefresh: () => {}, stopAutoRefresh: () => {},
  },
  channel: (_name: string) => {
    const ch = {
      handlers: [] as Handler[],
      on(_type: string, f: { table: string }, cb: (p: any) => void) { ch.handlers.push({ table: f.table, cb }); return ch; },
      subscribe(cb?: (s: string) => void) { channels.add(ch); setTimeout(() => cb?.('SUBSCRIBED'), 200); return ch; },
    };
    return ch;
  },
  removeChannel: (ch: any) => { channels.delete(ch); return Promise.resolve('ok'); },
  storage: {
    from: () => ({
      // Foto hanya disimpan sebagai blob URL di browser ini (tidak diunggah ke mana pun).
      upload: async (path: string, bytes: ArrayBuffer, o?: { contentType?: string }) => {
        try { blobs.set(path, URL.createObjectURL(new Blob([bytes], { type: o?.contentType ?? 'image/jpeg' }))); } catch { /* lingkungan tanpa Blob */ }
        return { data: { path }, error: null };
      },
      getPublicUrl: (path: string) => ({ data: { publicUrl: blobs.get(path) ?? '' } }),
    }),
  },
};

// ---------- pengganti Edge Function `api` ----------
let liveTimer: ReturnType<typeof setInterval> | null = null;

/** Menjalankan "botol masuk" contoh satu per satu, agar animasi/toast sesi aktif bisa dilihat. */
function runLiveScript(s: any) {
  if (liveTimer) clearInterval(liveTimer);
  let i = 0;
  const camp = D.campaigns.find((c) => c.active_status && new Date(c.start_date) <= new Date() && new Date(c.end_date) >= new Date());
  liveTimer = setInterval(() => {
    if (s.session_status !== 'active' || i >= D.LIVE_SCRIPT.length) { clearInterval(liveTimer!); liveTimer = null; return; }
    D.addDeposit(s, D.LIVE_SCRIPT[i++], new Date().toISOString(), camp?.multiplier ?? 1);
    emit('deposits'); emit('sessions');
    emit('wallets', D.wallets.find((w) => w.user_id === D.PREVIEW_USER_ID));
  }, 5000);
}

const usedReceipts = new Set<string>();

export async function previewApi(path: string, body: any): Promise<{ ok: boolean; status: number; code?: string; message?: string; data?: any }> {
  await new Promise((r) => setTimeout(r, 700));
  if (path === '/app/sessions') {
    const code = String(body?.qr ?? '').split('.')[2];
    const m = D.machines.find((x) => x.machine_code === code) ?? D.machines[0];
    const open = D.sessions.find((x) => x.user_id === D.PREVIEW_USER_ID && ['pending', 'active'].includes(x.session_status));
    if (open) return { ok: true, status: 200, data: { session_id: open.id, resumed: true, machine: { name: m.machine_name, code: m.machine_code, location: m.location } } };
    const s = D.newSession(m.id, 0, 'active');
    setTimeout(() => runLiveScript(s), 2500);
    return { ok: true, status: 200, data: { session_id: s.id, resumed: false, machine: { name: m.machine_name, code: m.machine_code, location: m.location } } };
  }
  if (path === '/app/sessions/end') {
    const s = D.sessions.find((x) => x.id === body?.session_id);
    if (s) { s.session_status = 'ended'; s.ended_at = new Date().toISOString(); s.end_reason = 'user'; emit('sessions'); }
    return { ok: true, status: 200, data: { ended: true } };
  }
  if (path === '/app/receipts') {
    const qr = parseWasteUpQr(String(body?.qr ?? ''));
    if (!qr) return { ok: false, status: 400, code: 'INVALID_QR', message: 'Ini bukan QR WasteUp.' };
    if (qr.kind !== 'receipt') return { ok: false, status: 400, code: 'WRONG_QR_TYPE', message: 'Ini bukan QR struk setoran.' };
    const key = `${qr.machineCode}|${qr.receiptId}`;
    if (usedReceipts.has(key)) return { ok: false, status: 409, code: 'RECEIPT_USED', message: 'QR struk ini sudah pernah diklaim.' };
    usedReceipts.add(key);
    const m = D.machines.find((x) => x.machine_code === qr.machineCode) ?? D.machines[0];
    const s = D.newSession(m.id, 0, 'ended', 'anonymous');
    s.user_id = D.PREVIEW_USER_ID; s.end_reason = 'receipt';
    const now = new Date().toISOString();
    const items = qr.items.map((b) => {
      const d = D.addDeposit(s, { weight_g: b.weight_g, volume_ml: b.volume_ml, barcode_read: b.barcode_read, material: b.material }, now);
      return { volume_ml: d.volume_ml, weight_g: d.weight_g, material: d.material, barcode_read: d.barcode_read, accepted: d.accepted, points: d.points, rejection_reason: d.rejection_reason };
    });
    emit('deposits'); emit('sessions'); emit('point_ledger');
    emit('wallets', D.wallets.find((w) => w.user_id === D.PREVIEW_USER_ID));
    return { ok: true, status: 200, data: {
      receipt_id: qr.receiptId, session_id: s.id, points: s.total_points, bottles: s.total_bottles, rejected: s.total_rejected, items,
      machine: { code: m.machine_code, name: m.machine_name, location: m.location },
    } };
  }
  if (path === '/app/claims') {
    const m = D.machines[0];
    const anon = D.newSession(m.id, 2, 'ended', 'anonymous');
    anon.user_id = D.PREVIEW_USER_ID; // diklaim ke akun pratinjau
    D.addDeposit(anon, { weight_g: 14, volume_ml: 330, barcode_read: true, product: 'prod-2' }, new Date().toISOString());
    emit('wallets', D.wallets.find((w) => w.user_id === D.PREVIEW_USER_ID));
    return { ok: true, status: 200, data: { points: anon.total_points, bottles: anon.total_bottles, awaiting_sync: false, machine: { name: m.machine_name } } };
  }
  return { ok: false, status: 501, code: 'NOT_IN_PREVIEW', message: 'Fitur ini butuh server dan tidak tersedia di pratinjau UI.' };
}
