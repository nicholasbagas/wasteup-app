/**
 * WasteUp API — logika rute (tanpa ketergantungan langsung ke Supabase agar bisa diuji).
 *
 * Basis URL produksi: https://<project-ref>.supabase.co/functions/v1/api
 *
 *  Aplikasi (Authorization: Bearer <JWT Supabase Auth>)
 *    POST /app/sessions        { qr }          → hubungkan akun ke mesin (QR sesi)
 *    POST /app/sessions/end    { session_id }  → akhiri sesi sendiri
 *    POST /app/claims          { qr }          → klaim sesi tanpa aplikasi (QR klaim)
 *    POST /app/receipts        { qr }          → klaim QR struk dari layar mesin (mesin boleh offline)
 *  Mesin (X-Machine-Code, X-Timestamp, X-Signature = HMAC-SHA256)
 *    GET  /device/session                      → ada sesi pengguna untuk dijalankan?
 *    POST /device/deposits     { ...botol }    → hasil pemeriksaan satu botol
 *    POST /device/session/end  { session_id | device_session_id, reason }
 *    POST /device/heartbeat    { fill_percentage, firmware_version }
 *  Admin (JWT + terdaftar di admin_users)
 *    POST /admin/machines                  → daftarkan mesin + buat secret (ditampilkan sekali)
 *    POST /admin/machines/rotate-secret    → ganti secret mesin
 */
import { evaluateDeposit, type Material, type ProductInfo } from '../_shared/points.ts';
import { parseWasteUpQr, sessionSigMessage, claimSigMessage, receiptSigMessage, currentWindow, CLAIM_TTL_SECONDS } from '../_shared/qrformat.ts';
import { canonicalRequest, hmacSha256Hex, randomSecretHex, safeEqualHex, sha256Hex } from '../_shared/crypto.ts';

export type Rpc = (fn: string, args: Record<string, unknown>) => Promise<any>;

export interface Deps {
  rpc: Rpc;
  /** Memverifikasi JWT pengguna; null bila tidak sah. */
  getUserId: (jwt: string) => Promise<string | null>;
  now?: () => number;
}

export const TIMESTAMP_TOLERANCE_S = 120;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-machine-code, x-timestamp, x-signature',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
}
const fail = (status: number, code: string, message: string) => json(status, { ok: false, code, message });

/** Status HTTP untuk kode kegagalan dari fungsi SQL. */
const CODE_STATUS: Record<string, number> = {
  UNKNOWN_MACHINE: 404, QR_EXPIRED: 410, QR_USED: 409, ACTIVE_SESSION_ELSEWHERE: 409,
  MACHINE_FULL: 409, MACHINE_UNAVAILABLE: 409, MACHINE_OFFLINE: 503, MACHINE_BUSY: 409,
  CLAIM_EXPIRED: 410, ALREADY_CLAIMED: 409, NOT_FOUND: 404, UNKNOWN_SESSION: 404,
  SESSION_EXPIRED: 409, SESSION_CLOSED: 409, RECEIPT_USED: 409, TOO_MANY_RECEIPTS: 429,
};
const fromRpc = (r: any) => (r?.ok ? json(200, r) : json(CODE_STATUS[r?.code] ?? 400, r));

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function routeOf(pathname: string): string {
  // /functions/v1/api/device/deposits atau /api/device/deposits → /device/deposits
  const m = /\/(app|device|admin|health)(\/.*)?$/.exec(pathname);
  return m ? `/${m[1]}${m[2] ?? ''}`.replace(/\/+$/, '') : pathname;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const route = routeOf(new URL(req.url).pathname);
  const now = deps.now ?? Date.now;
  try {
    if (route === '/health') return json(200, { ok: true, service: 'wasteup-api', time: new Date(now()).toISOString() });
    if (route.startsWith('/device/')) return await handleDevice(req, route, deps, now);
    if (route.startsWith('/app/') || route.startsWith('/admin/')) return await handleUser(req, route, deps, now);
    return fail(404, 'NOT_FOUND', 'Rute tidak ditemukan.');
  } catch (e) {
    console.error('api error', route, e);
    return fail(500, 'SERVER_ERROR', 'Terjadi kesalahan server. Coba lagi.');
  }
}

// ---------------------------------------------------------------------------
// Rute aplikasi & admin
// ---------------------------------------------------------------------------
async function handleUser(req: Request, route: string, deps: Deps, now: () => number): Promise<Response> {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const userId = token ? await deps.getUserId(token) : null;
  if (!userId) return fail(401, 'UNAUTHORIZED', 'Silakan masuk lagi.');
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Gunakan POST.');
  const body = await readJson(req);
  if (!body) return fail(400, 'BAD_JSON', 'Body harus JSON.');

  switch (route) {
    case '/app/sessions': return createSession(userId, body, deps, now);
    case '/app/sessions/end': {
      if (!UUID_RE.test(String(body.session_id ?? ''))) return fail(400, 'BAD_REQUEST', 'session_id tidak valid.');
      return fromRpc(await deps.rpc('api_app_end_session', { p_user: userId, p_session_id: body.session_id }));
    }
    case '/app/claims': return claim(userId, body, deps, now);
    case '/app/receipts': return receipt(userId, body, deps);
    case '/admin/machines':
    case '/admin/machines/rotate-secret': {
      const isAdmin = await deps.rpc('api_is_admin', { p_user: userId });
      if (isAdmin !== true) return fail(403, 'FORBIDDEN', 'Khusus administrator.');
      return route === '/admin/machines' ? adminCreateMachine(userId, body, deps) : adminRotate(userId, body, deps);
    }
  }
  return fail(404, 'NOT_FOUND', 'Rute tidak ditemukan.');
}

async function machineSecret(deps: Deps, code: string): Promise<{ machine_id: string; secret_hex: string } | null> {
  const rows = await deps.rpc('api_machine_auth', { p_code: code });
  const row = Array.isArray(rows) ? rows[0] : rows;
  return row?.machine_id ? row : null;
}

async function createSession(userId: string, body: any, deps: Deps, now: () => number): Promise<Response> {
  const qr = parseWasteUpQr(String(body.qr ?? ''));
  if (!qr) return fail(400, 'INVALID_QR', 'Ini bukan QR mesin WasteUp.');
  if (qr.kind !== 'session') return fail(400, 'WRONG_QR_TYPE', 'Ini QR klaim poin. Gunakan menu Klaim, bukan Scan Mesin.');
  const m = await machineSecret(deps, qr.machineCode);
  if (!m) return fail(404, 'UNKNOWN_MACHINE', 'Mesin tidak terdaftar.');
  const expected = (await hmacSha256Hex(m.secret_hex, sessionSigMessage(qr.machineCode, qr.window))).slice(0, 32);
  if (!safeEqualHex(expected, qr.sig)) return fail(400, 'INVALID_QR', 'Tanda tangan QR tidak sah.');
  return fromRpc(await deps.rpc('api_create_app_session', {
    p_user: userId, p_machine_code: qr.machineCode, p_window: qr.window, p_now_window: currentWindow(now()),
  }));
}

/**
 * QR struk: mesin mencetak daftar botol yang diterima + ID acak + HMAC dengan secret mesin.
 * Server memverifikasi tanda tangan, MENGHITUNG POIN SENDIRI dari data botol (points.ts),
 * lalu mencatat & mengkreditkan secara atomik. receipt_id hanya bisa dipakai sekali per mesin.
 */
async function receipt(userId: string, body: any, deps: Deps): Promise<Response> {
  const qr = parseWasteUpQr(String(body.qr ?? ''));
  if (!qr) return fail(400, 'INVALID_QR', 'Ini bukan QR WasteUp.');
  if (qr.kind !== 'receipt') return fail(400, 'WRONG_QR_TYPE', 'Ini bukan QR struk setoran.');
  const m = await machineSecret(deps, qr.machineCode);
  if (!m) return fail(404, 'UNKNOWN_MACHINE', 'Mesin tidak terdaftar.');
  const expected = (await hmacSha256Hex(m.secret_hex, receiptSigMessage(qr.machineCode, qr.receiptId, qr.itemsRaw))).slice(0, 32);
  if (!safeEqualHex(expected, qr.sig)) return fail(400, 'INVALID_QR', 'Tanda tangan QR struk tidak sah.');
  const ctx = await deps.rpc('api_deposit_context', {
    p_machine_id: m.machine_id, p_local_id: `${qr.receiptId}-0`, p_session_id: null, p_device_session_id: null, p_barcode: null,
  });
  const multiplier = ctx?.campaign ? Number(ctx.campaign.multiplier) : 1;
  const items = qr.items.map((b, i) => {
    const ev = evaluateDeposit({
      weight_g: b.weight_g, volume_ml: b.volume_ml, barcode_read: b.barcode_read, material: b.material,
      metal_detected: false, device_accepted: true, device_rejection_code: null, product: null, campaign_multiplier: multiplier,
    });
    // Barcode tidak ikut di QR (terlalu panjang): mesin sudah mencocokkannya, jadi bendera
    // "produk belum terdaftar" tidak berlaku di sini. Bendera berat berlebih tetap dipakai.
    const unknownBarcode = ev.flag_reason?.startsWith('Barcode terbaca') ?? false;
    return { idx: i + 1, weight_g: b.weight_g, barcode_read: b.barcode_read, ...ev,
      flagged: unknownBarcode ? false : ev.flagged, flag_reason: unknownBarcode ? null : ev.flag_reason };
  });
  return fromRpc(await deps.rpc('api_claim_receipt', {
    p_user: userId, p_machine_id: m.machine_id, p_receipt_id: qr.receiptId, p_token_hash: await sha256Hex(qr.raw),
    p_items: items, p_campaign_id: ctx?.campaign?.id ?? null,
  }));
}

async function claim(userId: string, body: any, deps: Deps, now: () => number): Promise<Response> {
  const qr = parseWasteUpQr(String(body.qr ?? ''));
  if (!qr) return fail(400, 'INVALID_QR', 'Ini bukan QR WasteUp.');
  if (qr.kind !== 'claim') return fail(400, 'WRONG_QR_TYPE', 'Ini QR sesi mesin. Gunakan Scan Mesin.');
  const nowS = Math.floor(now() / 1000);
  // QR klaim berlaku maks 2 menit sejak dibuat (+ toleransi jam 120 dtk).
  if (qr.expiresAt < nowS) return fail(410, 'CLAIM_EXPIRED', 'QR klaim sudah kedaluwarsa (berlaku 2 menit).');
  if (qr.expiresAt > nowS + CLAIM_TTL_SECONDS + TIMESTAMP_TOLERANCE_S) return fail(400, 'INVALID_QR', 'Masa berlaku QR tidak wajar.');
  const m = await machineSecret(deps, qr.machineCode);
  if (!m) return fail(404, 'UNKNOWN_MACHINE', 'Mesin tidak terdaftar.');
  const expected = (await hmacSha256Hex(m.secret_hex, claimSigMessage(qr.machineCode, qr.deviceSessionId, qr.expiresAt))).slice(0, 32);
  if (!safeEqualHex(expected, qr.sig)) return fail(400, 'INVALID_QR', 'Tanda tangan QR klaim tidak sah.');
  return fromRpc(await deps.rpc('api_claim_session', {
    p_user: userId, p_machine_code: qr.machineCode, p_device_session_id: qr.deviceSessionId,
    p_token_hash: await sha256Hex(qr.raw), p_expires_at: new Date(qr.expiresAt * 1000).toISOString(),
  }));
}

async function adminCreateMachine(adminId: string, body: any, deps: Deps): Promise<Response> {
  const code = String(body.machine_code ?? '').toUpperCase();
  if (!/^WST-[A-Z]{3}-[0-9]{4}$/.test(code)) return fail(400, 'BAD_REQUEST', 'Format ID mesin: WST-XXX-0000');
  const name = String(body.machine_name ?? '').trim();
  if (name.length < 3) return fail(400, 'BAD_REQUEST', 'Nama mesin wajib diisi.');
  const lat = body.latitude === null || body.latitude === undefined || body.latitude === '' ? null : Number(body.latitude);
  const lng = body.longitude === null || body.longitude === undefined || body.longitude === '' ? null : Number(body.longitude);
  if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) {
    return fail(400, 'BAD_REQUEST', 'Koordinat tidak valid.');
  }
  const secret = randomSecretHex(32);
  const r = await deps.rpc('api_admin_create_machine', {
    p_admin: adminId, p_code: code, p_name: name, p_location: String(body.location ?? ''),
    p_lat: lat, p_lng: lng, p_secret: secret,
  });
  if (!r?.ok) return fromRpc(r);
  return json(200, { ...r, secret_hex: secret, note: 'Simpan secret ini ke firmware sekarang. Server tidak akan menampilkannya lagi.' });
}

async function adminRotate(adminId: string, body: any, deps: Deps): Promise<Response> {
  if (!UUID_RE.test(String(body.machine_id ?? ''))) return fail(400, 'BAD_REQUEST', 'machine_id tidak valid.');
  const secret = randomSecretHex(32);
  const r = await deps.rpc('api_admin_rotate_secret', { p_admin: adminId, p_machine_id: body.machine_id, p_secret: secret });
  if (!r?.ok) return fromRpc(r);
  return json(200, { ...r, secret_hex: secret });
}

// ---------------------------------------------------------------------------
// Rute mesin (HMAC-SHA256)
// ---------------------------------------------------------------------------
async function handleDevice(req: Request, route: string, deps: Deps, now: () => number): Promise<Response> {
  const code = (req.headers.get('x-machine-code') ?? '').toUpperCase();
  const ts = req.headers.get('x-timestamp') ?? '';
  const sig = (req.headers.get('x-signature') ?? '').toLowerCase();
  if (!/^WST-[A-Z]{3}-[0-9]{4}$/.test(code) || !/^[0-9]{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) {
    return fail(401, 'BAD_SIGNATURE_HEADERS', 'Header autentikasi mesin tidak lengkap.');
  }
  if (Math.abs(Math.floor(now() / 1000) - Number(ts)) > TIMESTAMP_TOLERANCE_S) {
    return fail(401, 'STALE_TIMESTAMP', 'Selisih waktu lebih dari 120 detik. Sinkronkan jam (NTP).');
  }
  const bodyText = req.method === 'GET' ? '' : await req.text();
  if (bodyText.length > 8192) return fail(413, 'TOO_LARGE', 'Body terlalu besar.');
  const m = await machineSecret(deps, code);
  if (!m) return fail(401, 'UNKNOWN_MACHINE', 'Mesin tidak terdaftar.');
  const expected = await hmacSha256Hex(m.secret_hex, canonicalRequest(req.method, route, ts, await sha256Hex(bodyText)));
  if (!safeEqualHex(expected, sig)) return fail(401, 'BAD_SIGNATURE', 'Tanda tangan HMAC tidak sah.');

  let body: any = {};
  if (bodyText) {
    try { body = JSON.parse(bodyText); } catch { return fail(400, 'BAD_JSON', 'Body harus JSON.'); }
  }

  if (req.method === 'GET' && route === '/device/session') {
    return json(200, await deps.rpc('api_device_poll', { p_machine_id: m.machine_id }));
  }
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', 'Metode tidak didukung.');
  switch (route) {
    case '/device/deposits': return deposit(m.machine_id, body, deps);
    case '/device/session/end': {
      const sid = body.session_id && UUID_RE.test(String(body.session_id)) ? body.session_id : null;
      const dsid = typeof body.device_session_id === 'string' && /^[A-Za-z0-9]{4,24}$/.test(body.device_session_id) ? body.device_session_id : null;
      if (!sid && !dsid) return fail(400, 'BAD_REQUEST', 'session_id atau device_session_id wajib.');
      return json(200, await deps.rpc('api_device_end_session', {
        p_machine_id: m.machine_id, p_session_id: sid, p_device_session_id: dsid, p_reason: String(body.reason ?? 'device_end'),
      }));
    }
    case '/device/heartbeat': {
      const fill = body.fill_percentage === undefined || body.fill_percentage === null ? null : Number(body.fill_percentage);
      if (fill !== null && (!Number.isFinite(fill) || fill < 0 || fill > 100)) return fail(400, 'BAD_REQUEST', 'fill_percentage 0–100.');
      return json(200, await deps.rpc('api_device_heartbeat', {
        p_machine_id: m.machine_id, p_fill: fill, p_firmware: body.firmware_version ? String(body.firmware_version) : null,
      }));
    }
  }
  return fail(404, 'NOT_FOUND', 'Rute tidak ditemukan.');
}

const MATERIALS: Material[] = ['PET', 'HDPE', 'OTHER', 'UNKNOWN'];

export function validateDepositPayload(b: any): string | null {
  if (typeof b !== 'object' || b === null) return 'body harus objek';
  if (typeof b.local_id !== 'string' || !/^[A-Za-z0-9_-]{4,40}$/.test(b.local_id)) return 'local_id tidak valid';
  const hasSid = b.session_id !== null && b.session_id !== undefined;
  if (hasSid && !UUID_RE.test(String(b.session_id))) return 'session_id tidak valid';
  if (!hasSid && (typeof b.device_session_id !== 'string' || !/^[A-Za-z0-9]{4,24}$/.test(b.device_session_id))) {
    return 'session_id atau device_session_id wajib';
  }
  for (const k of ['weight_g', 'volume_ml', 'diameter_mm']) {
    if (b[k] !== null && b[k] !== undefined && (typeof b[k] !== 'number' || !Number.isFinite(b[k]))) return `${k} harus angka atau null`;
  }
  for (const k of ['barcode_read', 'metal_detected', 'accepted']) {
    if (typeof b[k] !== 'boolean') return `${k} harus boolean`;
  }
  if (b.barcode !== null && b.barcode !== undefined && (typeof b.barcode !== 'string' || !/^[0-9]{8,14}$/.test(b.barcode))) {
    return 'barcode harus 8–14 digit';
  }
  if (b.barcode_read && !b.barcode) return 'barcode_read=true tetapi barcode kosong';
  if (!MATERIALS.includes(b.material)) return 'material: PET | HDPE | OTHER | UNKNOWN';
  if (b.measured_at !== undefined && b.measured_at !== null && Number.isNaN(Date.parse(String(b.measured_at)))) {
    return 'measured_at harus ISO-8601';
  }
  return null;
}

async function deposit(machineId: string, b: any, deps: Deps): Promise<Response> {
  const err = validateDepositPayload(b);
  if (err) return fail(400, 'BAD_REQUEST', err);
  const sessionId = b.session_id ?? null;
  const ctx = await deps.rpc('api_deposit_context', {
    p_machine_id: machineId, p_local_id: b.local_id, p_session_id: sessionId,
    p_device_session_id: sessionId ? null : b.device_session_id, p_barcode: b.barcode_read ? b.barcode : null,
  });
  if (ctx?.duplicate) return json(200, depositReply({ ok: true, duplicate: true, deposit: ctx.deposit }));
  if (ctx?.error) return fail(CODE_STATUS[ctx.error] ?? 400, ctx.error, 'Sesi tidak dikenal untuk mesin ini.');

  const product: ProductInfo | null = ctx?.product
    ? { id: ctx.product.id, material: ctx.product.material, volume_ml: Number(ctx.product.volume_ml), empty_weight_g: Number(ctx.product.empty_weight_g) }
    : null;
  const ev = evaluateDeposit({
    weight_g: b.weight_g ?? null,
    volume_ml: b.volume_ml ?? null,
    barcode_read: b.barcode_read,
    material: b.material,
    metal_detected: b.metal_detected,
    device_accepted: b.accepted,
    device_rejection_code: b.rejection_code ?? null,
    product,
    campaign_multiplier: ctx?.campaign ? Number(ctx.campaign.multiplier) : 1,
  });
  const r = await deps.rpc('api_record_deposit', {
    p_machine_id: machineId,
    p: {
      local_id: b.local_id, session_id: sessionId, device_session_id: sessionId ? null : b.device_session_id,
      barcode: b.barcode ?? null, weight_g: b.weight_g ?? null, diameter_mm: b.diameter_mm ?? null,
      barcode_read: b.barcode_read, metal_detected: b.metal_detected, measured_at: b.measured_at ?? null,
    },
    e: { ...ev, product_id: product?.id ?? null, campaign_id: ctx?.campaign?.id ?? null },
  });
  if (!r?.ok) return fromRpc({ ...r, message: r?.message ?? 'Setoran tidak dapat dicatat.' });
  return json(200, depositReply(r));
}

/** Balasan ringkas untuk firmware (LCD menampilkan poin dari server). */
function depositReply(r: any) {
  const d = r.deposit ?? {};
  return {
    ok: true, duplicate: !!r.duplicate, credited: !!r.credited, deposit_id: d.id, local_id: d.local_id,
    accepted: d.accepted, points: d.points, status: d.status, rejection_reason: d.rejection_reason ?? null,
  };
}

async function readJson(req: Request): Promise<any | null> {
  try {
    const t = await req.text();
    if (t.length > 4096) return null;
    return t ? JSON.parse(t) : {};
  } catch {
    return null;
  }
}
