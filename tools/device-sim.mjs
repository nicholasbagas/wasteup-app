#!/usr/bin/env node
/**
 * WasteUp — SIMULATOR MESIN (pengganti ESP32 untuk pengujian ujung-ke-ujung).
 *
 * Berbicara ke server SAMA PERSIS seperti firmware Smart Lid v2 seharusnya:
 * request ditandatangani HMAC-SHA256, QR sesi berganti tiap 30 detik, QR klaim 2 menit.
 * Ini BUKAN mesin fisik; gunakan untuk menguji aplikasi + backend sebelum ESP32 siap.
 *
 * Pakai:
 *   export WU_API=https://<ref>.supabase.co/functions/v1/api
 *   export WU_MACHINE_CODE=WST-SBY-0001
 *   export WU_MACHINE_SECRET=<64 hex dari dashboard admin>
 *   node tools/device-sim.mjs            # mode interaktif + "LCD virtual" di http://localhost:8787
 *   node tools/device-sim.mjs qr         # cetak teks QR sesi saat ini
 *   node tools/device-sim.mjs struk 1 2 4  # QR STRUK (mode offline): botol 1, 2, 4 → teks QR + LCD virtual
 *
 * Tombol di mode interaktif:
 *   1 botol 600 ml barcode   2 botol 330 ml barcode   3 botol 1,5 L barcode
 *   4 botol tanpa barcode    5 botol masih berisi     6 kaleng/logam
 *   f tong 96 % (penuh)      n tong 40 % (normal)     e akhiri sesi
 *   a mulai sesi TANPA aplikasi (anonim)   c tampilkan QR klaim (akhiri sesi anonim)
 *   q keluar
 */
import { createHmac, createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import readline from 'node:readline';

const require = createRequire(import.meta.url);
let qrcode = null;
try { qrcode = require('qrcode-generator'); } catch { /* opsional */ }

const API = (process.env.WU_API ?? '').replace(/\/$/, '');
const CODE = process.env.WU_MACHINE_CODE ?? '';
const SECRET = process.env.WU_MACHINE_SECRET ?? '';
const PORT = Number(process.env.WU_LCD_PORT ?? 8787);
const FW = 'sim-1.0.0';

if (!/^WST-[A-Z]{3}-[0-9]{4}$/.test(CODE) || !/^[0-9a-f]{64}$/.test(SECRET)) {
  console.error('Set WU_MACHINE_CODE (WST-XXX-0000) dan WU_MACHINE_SECRET (64 hex).');
  process.exit(1);
}

const hmac = (msg) => createHmac('sha256', Buffer.from(SECRET, 'hex')).update(msg).digest('hex');
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const nowS = () => Math.floor(Date.now() / 1000);
const windowNow = () => Math.floor(nowS() / 30);

export function sessionQr() {
  const w = windowNow();
  return `WU1.S.${CODE}.${w}.${hmac(`S|${CODE}|${w}`).slice(0, 32)}`;
}
export function claimQr(dsid) {
  const exp = nowS() + 120;
  return `WU1.C.${CODE}.${dsid}.${exp}.${hmac(`C|${CODE}|${dsid}|${exp}`).slice(0, 32)}`;
}

async function call(method, path, body) {
  if (!API) throw new Error('WU_API belum di-set');
  const text = body === undefined ? '' : JSON.stringify(body);
  const ts = String(nowS());
  const sig = hmac(`${method}\n${path}\n${ts}\n${sha256(text)}`);
  const res = await fetch(API + path, {
    method,
    headers: { 'X-Machine-Code': CODE, 'X-Timestamp': ts, 'X-Signature': sig, 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : text,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

if (process.argv[2] === 'qr') {
  console.log(sessionQr());
  process.exit(0);
}

/** QR struk: format WU1.R (lihat qrformat.ts). Tidak butuh internet; ID acak tiap struk. */
export function receiptQr(bottles) {
  const rid = Array.from(randomBytes(10), (b) => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
  const items = bottles.map((b) => {
    const f = b.material === 'HDPE' ? (b.barcode_read ? 'C' : 'D') : (b.barcode_read ? 'A' : 'B');
    return `${Math.round(b.volume_ml).toString(36)}-${Math.round(b.weight_g * 10).toString(36)}-${f}`;
  }).join('_');
  return `WU1.R.${CODE}.${rid}.${items}.${hmac(`R|${CODE}|${rid}|${items}`).slice(0, 32)}`;
}

// ---------------------------------------------------------------------------
// Keadaan mesin
// ---------------------------------------------------------------------------
const state = {
  session: null, // { id, user_display_name } dari server
  anon: null, // device_session_id untuk sesi tanpa aplikasi
  claim: null, // teks QR klaim yang sedang tampil
  lastBottleAt: 0,
  queue: [], // antrean offline (seperti flash di ESP32)
  lcd: 'SIAGA — pindai QR',
};
let seq = 0;
const localId = () => `SIM${Date.now().toString(36)}${(seq++).toString(36)}`.slice(0, 40);

const BOTTLES = {
  1: { weight_g: 16.4, volume_ml: 600, barcode_read: true, barcode: '8990000000600', material: 'PET', metal_detected: false, accepted: true },
  2: { weight_g: 14, volume_ml: 330, barcode_read: true, barcode: '8990000000330', material: 'PET', metal_detected: false, accepted: true },
  3: { weight_g: 35, volume_ml: 1500, barcode_read: true, barcode: '8990000001500', material: 'PET', metal_detected: false, accepted: true },
  4: { weight_g: 16.4, volume_ml: 600, barcode_read: false, barcode: null, material: 'PET', metal_detected: false, accepted: true },
  5: { weight_g: 612, volume_ml: 600, barcode_read: true, barcode: '8990000000600', material: 'PET', metal_detected: false, accepted: false, rejection_code: 'NOT_EMPTY' },
  6: { weight_g: 15, volume_ml: 330, barcode_read: false, barcode: null, material: 'OTHER', metal_detected: true, accepted: false, rejection_code: 'METAL' },
};

if (process.argv[2] === 'struk') {
  // Hanya botol yang diterima mesin yang masuk struk; yang ditolak dikembalikan ke pengguna.
  const keys = process.argv.slice(3).length ? process.argv.slice(3) : ['1', '2', '4'];
  const accepted = keys.map((k) => BOTTLES[k]).filter((b) => b && b.accepted).slice(0, 20);
  if (!accepted.length) { console.error('Tidak ada botol diterima. Pakai kunci 1–4.'); process.exit(1); }
  const text = receiptQr(accepted);
  console.log(text);
  if (qrcode) { const q = qrcode(0, 'M'); q.addData(text); q.make(); console.log(q.createASCII(1, 1)); }
  process.exit(0);
}

async function sendDeposit(payload) {
  try {
    const r = await call('POST', '/device/deposits', payload);
    if (r.status >= 500 || r.status === 0) throw new Error(`HTTP ${r.status}`);
    const j = r.json;
    if (!j.ok) { log(`✗ server menolak setoran: ${j.code} ${j.message ?? ''}`); return; }
    state.lcd = j.accepted ? `DITERIMA +${j.points} poin` : `DITOLAK: ${j.rejection_reason}`;
    log(`${j.accepted ? '✓' : '✗'} ${payload.local_id} → ${j.accepted ? `+${j.points} poin` : j.rejection_reason}${j.duplicate ? ' (duplikat, tidak digandakan)' : ''}`);
  } catch (e) {
    state.queue.push(payload);
    log(`… offline, setoran ${payload.local_id} diantrekan (${state.queue.length})`);
  }
}

async function insert(k) {
  const b = BOTTLES[k];
  if (!state.session && !state.anon) {
    // Seperti firmware: botol tanpa sesi → mulai sesi anonim otomatis.
    state.anon = `A${randomBytes(5).toString('hex')}`;
    log(`Sesi tanpa aplikasi dimulai: ${state.anon}`);
  }
  state.lastBottleAt = Date.now();
  const payload = {
    local_id: localId(),
    ...(state.session ? { session_id: state.session.id } : { device_session_id: state.anon }),
    ...b,
    diameter_mm: b.volume_ml >= 1500 ? 90 : b.volume_ml >= 600 ? 65 : 56,
    measured_at: new Date().toISOString(),
  };
  await sendDeposit(payload);
}

async function endSession(reason = 'button') {
  if (state.session) {
    const r = await call('POST', '/device/session/end', { session_id: state.session.id, reason });
    log(`Sesi ${state.session.id.slice(0, 8)} diakhiri (${reason}) → ${r.status}`);
    state.session = null;
    state.lcd = 'SIAGA — pindai QR';
  } else if (state.anon) {
    await call('POST', '/device/session/end', { device_session_id: state.anon, reason });
    state.claim = claimQr(state.anon);
    log(`QR KLAIM (berlaku 2 menit, sekali pakai):\n   ${state.claim}`);
    state.lcd = 'Pindai QR klaim dengan aplikasi WasteUp';
    setTimeout(() => { state.claim = null; state.lcd = 'SIAGA — pindai QR'; }, 120000);
    state.anon = null;
  }
}

async function poll() {
  try {
    while (state.queue.length) {
      const p = state.queue[0];
      const r = await call('POST', '/device/deposits', p);
      if (r.status >= 500) break;
      state.queue.shift();
      log(`↻ antrean terkirim ${p.local_id}: ${r.json.accepted ? `+${r.json.points}` : r.json.rejection_reason ?? r.json.code}`);
    }
    const r = await call('GET', '/device/session');
    if (r.status !== 200) { log(`poll ${r.status} ${r.json.code ?? ''}`); return; }
    const s = r.json.session;
    if (s && (!state.session || state.session.id !== s.id)) {
      state.session = s; state.anon = null; state.claim = null; state.lastBottleAt = Date.now();
      state.lcd = `Halo, ${s.user_display_name}! Silakan masukkan botol.`;
      log(`LED BIRU · ${state.lcd}`);
    } else if (!s && state.session) {
      log('Sesi ditutup dari aplikasi/server.');
      state.session = null; state.lcd = 'SIAGA — pindai QR';
    }
    if (state.session && Date.now() - state.lastBottleAt > 60000) await endSession('idle_60s');
  } catch (e) {
    log(`poll gagal: ${e.message}`);
  }
}

function log(m) { console.log(`[${new Date().toLocaleTimeString('id-ID')}] ${m}`); }

function qrSvg(text) {
  if (!qrcode) return `<pre>${text}</pre>`;
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

createServer((req, res) => {
  const text = state.claim ?? (state.session ? null : sessionQr());
  const left = 30 - (nowS() % 30);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta name=viewport content="width=device-width"><meta http-equiv=refresh content=2>
<body style="font-family:sans-serif;background:#141816;color:#fff;text-align:center;padding:20px">
<div style="background:#c8372d;padding:6px;border-radius:8px;font-weight:bold">SIMULATOR — BUKAN MESIN FISIK</div>
<h2>${CODE}</h2><p style="font-size:20px">${state.lcd}</p>
${text ? `<div style="background:#fff;display:inline-block;padding:10px;border-radius:10px;width:300px">${qrSvg(text)}</div>
<p>${state.claim ? 'QR KLAIM · 2 menit · sekali pakai' : `QR sesi berganti dalam ${left} dtk`}</p>` : '<p>Sesi berjalan</p>'}
</body>`);
}).listen(PORT, () => log(`LCD virtual: http://localhost:${PORT} (buka di laptop, pindai dengan aplikasi)`));

await call('POST', '/device/heartbeat', { fill_percentage: 20, firmware_version: FW }).then((r) => log(`heartbeat → ${r.status} ${JSON.stringify(r.json)}`));
setInterval(poll, 2000);
setInterval(() => call('POST', '/device/heartbeat', { firmware_version: FW }).catch(() => {}), 30000);

readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) process.stdin.setRawMode(true);
process.stdin.on('keypress', async (_s, key) => {
  const k = key?.name ?? _s;
  if (k === 'q' || (key?.ctrl && k === 'c')) process.exit(0);
  if (BOTTLES[k]) return insert(k);
  if (k === 'e' || k === 'c') return endSession('button');
  if (k === 'a') { state.anon = `A${randomBytes(5).toString('hex')}`; return log(`Sesi tanpa aplikasi: ${state.anon}`); }
  if (k === 'f') return call('POST', '/device/heartbeat', { fill_percentage: 96 }).then((r) => log(`tong 96% → ${r.json.operational_status}`));
  if (k === 'n') return call('POST', '/device/heartbeat', { fill_percentage: 40 }).then((r) => log(`tong 40% → ${r.json.operational_status}`));
});
log('Siap. Tekan 1–6 untuk memasukkan botol, e akhiri, a/c sesi tanpa aplikasi, q keluar.');
