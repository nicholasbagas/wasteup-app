/**
 * Uji integrasi API WasteUp: handler Edge Function + skema SQL nyata (Postgres lokal).
 * Menjalankan alur lengkap tanpa perangkat fisik: mesin disimulasikan dengan
 * request yang ditandatangani HMAC persis seperti kontrak firmware.
 *
 *   PGURL=postgres://postgres@localhost:54329/wu deno test -A supabase/tests/api_flow.test.ts
 */
import postgres from 'npm:postgres@3';
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps } from '../functions/api/handler.ts';
import { canonicalRequest, hmacSha256Hex, sha256Hex } from '../functions/_shared/crypto.ts';
import { currentWindow, sessionSigMessage, claimSigMessage, receiptSigMessage, encodeReceiptItems, type ReceiptItem } from '../functions/_shared/qrformat.ts';

const sql = postgres(Deno.env.get('PGURL') ?? 'postgres://postgres@localhost:54329/wu', { onnotice: () => {} });
const BASE = 'http://localhost/functions/v1/api';

const rpc: Deps['rpc'] = async (fn, args) => {
  const keys = Object.keys(args);
  // postgres.js men-serialisasi objek sendiri untuk parameter ::jsonb.
  const params = keys.map((k) => args[k]);
  const call = keys.map((k, i) => {
    const v = args[k];
    const cast = v !== null && typeof v === 'object' ? '::jsonb' : '';
    return `${k} => $${i + 1}${cast}`;
  }).join(', ');
  const rows = await sql.unsafe(`select * from public.${fn}(${call})`, params as any[]);
  if (rows.length === 1 && Object.keys(rows[0]).length === 1 && fn in rows[0]) return rows[0][fn];
  return rows;
};
// Token uji: "tok-<uuid>" → uuid (meniru verifikasi JWT Supabase).
const deps: Deps = { rpc, getUserId: async (t) => (t.startsWith('tok-') ? t.slice(4) : null) };

async function app(userId: string, path: string, body: unknown) {
  const res = await handle(new Request(BASE + path, {
    method: 'POST', headers: { authorization: `Bearer tok-${userId}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }), deps);
  return { status: res.status, body: await res.json() };
}

async function device(code: string, secret: string, method: string, path: string, body?: unknown, tsOffset = 0) {
  const text = body === undefined ? '' : JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000) + tsOffset);
  const sig = await hmacSha256Hex(secret, canonicalRequest(method, path, ts, await sha256Hex(text)));
  const res = await handle(new Request(BASE + path, {
    method, headers: { 'x-machine-code': code, 'x-timestamp': ts, 'x-signature': sig, 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : text,
  }), deps);
  return { status: res.status, body: await res.json() };
}

async function sessionQr(code: string, secret: string, window = currentWindow()) {
  return `WU1.S.${code}.${window}.${(await hmacSha256Hex(secret, sessionSigMessage(code, window))).slice(0, 32)}`;
}
async function claimQr(code: string, secret: string, dsid: string, expires: number) {
  return `WU1.C.${code}.${dsid}.${expires}.${(await hmacSha256Hex(secret, claimSigMessage(code, dsid, expires))).slice(0, 32)}`;
}

async function receiptQr(code: string, secret: string, rid: string, items: ReceiptItem[]) {
  const it = encodeReceiptItems(items);
  return `WU1.R.${code}.${rid}.${it}.${(await hmacSha256Hex(secret, receiptSigMessage(code, rid, it))).slice(0, 32)}`;
}

async function newUser(name: string): Promise<string> {
  const [u] = await sql`insert into auth.users (email, raw_user_meta_data)
    values (${name.toLowerCase() + '@contoh.id'}, ${sql.json({ full_name: name, username: name.toLowerCase() })}) returning id`;
  return u.id;
}
const wallet = async (u: string) => (await sql`select * from public.wallets where user_id = ${u}`)[0];

let dep = 0;
const bottle = (o: Record<string, unknown>) => ({
  local_id: `L${Date.now().toString(36)}${++dep}`, material: 'PET', metal_detected: false, accepted: true,
  barcode_read: false, barcode: null, ...o,
});

Deno.test({ name: 'alur lengkap WasteUp (QR → sesi → botol → poin → klaim → admin)', sanitizeOps: false, sanitizeResources: false }, async (t) => {
  await sql`truncate public.admin_audit_log, public.receipts, public.claims, public.point_ledger, public.qr_session_tokens, public.campaigns,
    public.machine_secrets, public.products, auth.users cascade`;
  await sql`alter table public.deposits disable trigger deposits_protect`;
  await sql`delete from public.deposits`; await sql`delete from public.sessions`; await sql`delete from public.machines`;
  await sql`alter table public.deposits enable trigger deposits_protect`;

  const nicholas = await newUser('Nicholas');
  const budi = await newUser('Budi');
  const adminId = await newUser('Admin');
  await sql`insert into public.admin_users (user_id) values (${adminId})`;
  await sql`insert into public.products (barcode, product_name, material, volume_ml, empty_weight_g)
            values ('8990000000600', 'UJI Botol 600 ml', 'PET', 600, 16.4)`;

  let M = '', SECRET = '', M2 = '', SECRET2 = '';

  await t.step('admin mendaftarkan mesin; pengguna biasa ditolak', async () => {
    const no = await app(budi, '/admin/machines', { machine_code: 'WST-SBY-0009', machine_name: 'X' });
    assertEquals(no.status, 403);
    const r = await app(adminId, '/admin/machines', {
      machine_code: 'WST-SBY-0001', machine_name: 'WasteUp Surabaya 001', location: 'Lab uji', latitude: -7.2575, longitude: 112.7521,
    });
    assertEquals(r.status, 200); assertEquals(r.body.secret_hex.length, 64);
    M = 'WST-SBY-0001'; SECRET = r.body.secret_hex;
    const r2 = await app(adminId, '/admin/machines', { machine_code: 'WST-SBY-0002', machine_name: 'WasteUp Surabaya 002' });
    M2 = 'WST-SBY-0002'; SECRET2 = r2.body.secret_hex;
    const dup = await app(adminId, '/admin/machines', { machine_code: 'WST-SBY-0001', machine_name: 'dup' });
    assertEquals(dup.status, 400);
  });

  await t.step('HMAC mesin: tanda tangan salah & timestamp basi ditolak', async () => {
    assertEquals((await device(M, 'ab'.repeat(32), 'POST', '/device/heartbeat', { fill_percentage: 10 })).status, 401);
    assertEquals((await device(M, SECRET, 'POST', '/device/heartbeat', { fill_percentage: 10 }, -121)).body.code, 'STALE_TIMESTAMP');
    const ok = await device(M, SECRET, 'POST', '/device/heartbeat', { fill_percentage: 10, firmware_version: 'v2.0.0' });
    assertEquals(ok.status, 200); assertEquals(ok.body.operational_status, 'active');
    assertEquals((await device(M2, SECRET2, 'POST', '/device/heartbeat', { fill_percentage: 5 })).status, 200);
  });

  let sessionId = '';
  await t.step('QR sesi: palsu, kedaluwarsa, salah jenis, tak dikenal ditolak; valid diterima', async () => {
    const forged = (await sessionQr(M, SECRET)).replace(/.$/, (c) => (c === '0' ? '1' : '0'));
    assertEquals((await app(nicholas, '/app/sessions', { qr: forged })).body.code, 'INVALID_QR');
    assertEquals((await app(nicholas, '/app/sessions', { qr: await sessionQr(M, SECRET, currentWindow() - 3) })).body.code, 'QR_EXPIRED');
    assertEquals((await app(nicholas, '/app/sessions', { qr: 'https://contoh.com/promo' })).body.code, 'INVALID_QR');
    assertEquals((await app(nicholas, '/app/sessions', { qr: await sessionQr('WST-JKT-0404', SECRET) })).status, 404);
    const cq = await claimQr(M, SECRET, 'ANON0001', Math.floor(Date.now() / 1000) + 100);
    assertEquals((await app(nicholas, '/app/sessions', { qr: cq })).body.code, 'WRONG_QR_TYPE');
    assertEquals((await app('00000000-0000-0000-0000-000000000000', '/app/sessions', {})).status, 400);

    const r = await app(nicholas, '/app/sessions', { qr: await sessionQr(M, SECRET) });
    assertEquals(r.status, 200, JSON.stringify(r.body)); assertEquals(r.body.user_name, 'Nicholas');
    sessionId = r.body.session_id;
    // Pemindaian ganda oleh pengguna yang sama → sesi yang sama (idempoten)
    const again = await app(nicholas, '/app/sessions', { qr: await sessionQr(M, SECRET) });
    assertEquals(again.body.session_id, sessionId); assertEquals(again.body.resumed, true);
    // Pengguna lain tidak bisa merebut mesin yang sedang dipakai
    assertEquals((await app(budi, '/app/sessions', { qr: await sessionQr(M, SECRET) })).body.code, 'MACHINE_BUSY');
    // Pengguna yang sama tidak bisa membuka sesi kedua di mesin lain
    assertEquals((await app(nicholas, '/app/sessions', { qr: await sessionQr(M2, SECRET2) })).body.code, 'ACTIVE_SESSION_ELSEWHERE');
  });

  await t.step('mesin mengambil sesi lewat GET /device/session', async () => {
    const r = await device(M, SECRET, 'GET', '/device/session');
    assertEquals(r.body.session.id, sessionId); assertEquals(r.body.session.user_display_name, 'Nicholas');
    assertEquals(r.body.session.status, 'active');
    const other = await device(M2, SECRET2, 'GET', '/device/session');
    assertEquals(other.body.session, null);
  });

  await t.step('setoran botol: poin dihitung server sesuai tabel contoh', async () => {
    const b600 = bottle({ session_id: sessionId, weight_g: 16.4, volume_ml: 600, barcode_read: true, barcode: '8990000000600' });
    const r1 = await device(M, SECRET, 'POST', '/device/deposits', b600);
    assertEquals(r1.body.points, 28); assertEquals(r1.body.credited, true); assertEquals(r1.body.status, 'success');
    // Kirim ulang (koneksi putus) → tidak menggandakan poin
    const dup = await device(M, SECRET, 'POST', '/device/deposits', b600);
    assertEquals(dup.body.duplicate, true); assertEquals(dup.body.points, 28);
    assertEquals((await wallet(nicholas)).balance, 28);

    // Barcode tak terdaftar: faktor 1, ditandai untuk admin
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 14, volume_ml: 330, barcode_read: true, barcode: '8990000000330' }))).body.points, 21);
    // Tanpa barcode: faktor 0,5
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 16.4, volume_ml: 600 }))).body.points, 14);
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 35, volume_ml: 1500, barcode_read: true, barcode: '8990000001500' }))).body.points, 65);
    // Ditolak mesin (logam) → 0 poin
    const metal = await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 15, volume_ml: 330, material: 'OTHER', metal_detected: true, accepted: false, rejection_code: 'METAL' }));
    assertEquals(metal.body.points, 0); assertEquals(metal.body.rejection_reason, 'Logam terdeteksi');
    // Mesin bilang diterima, tapi berat jelas berisi air → server menolak
    const full = await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 612, volume_ml: 600, barcode_read: true, barcode: '8990000000600' }));
    assertEquals(full.body.accepted, false); assertEquals(full.body.rejection_reason, 'Botol masih berisi');
    // Payload rusak ditolak
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits', { local_id: 'x' })).status, 400);

    const w = await wallet(nicholas);
    assertEquals(w.balance, 128); assertEquals(w.total_bottles, 4);
    const ledger = await sql`select points_change, balance_after from public.point_ledger where user_id = ${nicholas} order by created_at`;
    assertEquals(ledger.length, 4); assertEquals(ledger[3].balance_after, 128);
    const s = (await sql`select * from public.sessions where id = ${sessionId}`)[0];
    assertEquals(s.total_points, 128); assertEquals(s.total_bottles, 4); assertEquals(s.total_rejected, 2);
    const flagged = await sql`select count(*)::int as n from public.deposits where flagged`;
    assertEquals(flagged[0].n, 2); // barcode 330 & 1500 tidak terdaftar
  });

  await t.step('pengali kampanye diterapkan di server, maks 120 per botol', async () => {
    await sql`insert into public.campaigns (campaign_name, multiplier, start_date, end_date)
              values ('Uji x2', 2, now() - interval '1 hour', now() + interval '1 hour')`;
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 16.4, volume_ml: 600, barcode_read: true, barcode: '8990000000600' }))).body.points, 57);
    // 1,5 L × 2 = 130 → dibatasi 120
    assertEquals((await device(M, SECRET, 'POST', '/device/deposits',
      bottle({ session_id: sessionId, weight_g: 35, volume_ml: 1500, barcode_read: true, barcode: '8990000001500' }))).body.points, 120);
    await sql`update public.campaigns set active_status = false`;
    assertEquals((await wallet(nicholas)).balance, 128 + 57 + 120);
  });

  await t.step('pengguna mengakhiri sesi; mesin melihatnya', async () => {
    const r = await app(nicholas, '/app/sessions/end', { session_id: sessionId });
    assertEquals(r.body.session.session_status, 'ended');
    assertEquals((await device(M, SECRET, 'GET', '/device/session')).body.session, null);
    // Budi tidak bisa mengakhiri sesi orang lain
    assertEquals((await app(budi, '/app/sessions/end', { session_id: sessionId })).status, 404);
  });

  await t.step('QR yang sama tidak bisa dipakai ulang oleh orang lain', async () => {
    const qr = await sessionQr(M, SECRET, currentWindow() - 1); // jendela sebelumnya, masih berlaku
    const first = await app(budi, '/app/sessions', { qr });
    assertEquals(first.status, 200, JSON.stringify(first.body));
    await app(budi, '/app/sessions/end', { session_id: first.body.session_id });
    assertEquals((await app(nicholas, '/app/sessions', { qr })).body.code, 'QR_USED');
  });

  await t.step('batas 50 botol per sesi', async () => {
    const r = await app(nicholas, '/app/sessions', { qr: await sessionQr(M2, SECRET2) });
    assertEquals(r.status, 200, JSON.stringify(r.body));
    await device(M2, SECRET2, 'GET', '/device/session');
    let last: any = null;
    for (let i = 0; i < 51; i++) {
      last = await device(M2, SECRET2, 'POST', '/device/deposits', bottle({ session_id: r.body.session_id, weight_g: 14, volume_ml: 330 }));
    }
    assertEquals(last.body.accepted, false); assertEquals(last.body.rejection_reason, 'Batas 50 botol per sesi tercapai.');
    const s = (await sql`select total_bottles from public.sessions where id = ${r.body.session_id}`)[0];
    assertEquals(s.total_bottles, 50);
    await app(nicholas, '/app/sessions/end', { session_id: r.body.session_id });
  });

  await t.step('sesi tanpa aplikasi: QR klaim sekali pakai, 2 menit, termasuk setoran yang menyusul', async () => {
    await device(M, SECRET, 'POST', '/device/deposits', bottle({ device_session_id: 'ANON0001', weight_g: 16.4, volume_ml: 600, barcode_read: true, barcode: '8990000000600' }));
    await device(M, SECRET, 'POST', '/device/deposits', bottle({ device_session_id: 'ANON0001', weight_g: 14, volume_ml: 330 }));
    const before = (await wallet(budi)).balance;
    const exp = Math.floor(Date.now() / 1000) + 120;
    const qr = await claimQr(M, SECRET, 'ANON0001', exp);
    assertEquals((await app(budi, '/app/sessions', { qr })).body.code, 'WRONG_QR_TYPE');
    const c = await app(budi, '/app/claims', { qr });
    assertEquals(c.status, 200, JSON.stringify(c.body)); assertEquals(c.body.points, 28 + 10); assertEquals(c.body.bottles, 2);
    assertEquals((await app(budi, '/app/claims', { qr })).body.code, 'ALREADY_CLAIMED');
    assertEquals((await app(nicholas, '/app/claims', { qr })).body.code, 'ALREADY_CLAIMED');
    // Setoran sesi itu yang baru tiba setelah klaim (mesin sempat offline) tetap masuk ke Budi
    const late = await device(M, SECRET, 'POST', '/device/deposits', bottle({ device_session_id: 'ANON0001', weight_g: 35, volume_ml: 1500, barcode_read: true, barcode: '8990000001500' }));
    assertEquals(late.body.credited, true);
    assertEquals((await wallet(budi)).balance, before + 28 + 10 + 65);
    // Kedaluwarsa & palsu
    const old = await claimQr(M, SECRET, 'ANON0002', Math.floor(Date.now() / 1000) - 5);
    assertEquals((await app(budi, '/app/claims', { qr: old })).body.code, 'CLAIM_EXPIRED');
    const fake = await claimQr(M, 'cd'.repeat(32), 'ANON0003', exp);
    assertEquals((await app(budi, '/app/claims', { qr: fake })).body.code, 'INVALID_QR');
    await device(M, SECRET, 'POST', '/device/session/end', { device_session_id: 'ANON0001', reason: 'button' });
  });

  await t.step('QR struk: mesin offline, poin dihitung server, sekali pakai, palsu ditolak', async () => {
    const before = (await wallet(budi)).balance;
    const items: ReceiptItem[] = [
      { volume_ml: 600, weight_g: 16.4, material: 'PET', barcode_read: true },   // 28
      { volume_ml: 600, weight_g: 16.4, material: 'PET', barcode_read: false },  // 14
      { volume_ml: 1500, weight_g: 35, material: 'PET', barcode_read: true },    // 65
      { volume_ml: 600, weight_g: 612, material: 'PET', barcode_read: true },    // masih berisi → 0
    ];
    const qr = await receiptQr(M2, SECRET2, 'a1b2c3d4e5', items);
    assertEquals((await app(budi, '/app/claims', { qr })).body.code, 'WRONG_QR_TYPE');
    const r = await app(budi, '/app/receipts', { qr });
    assertEquals(r.status, 200, JSON.stringify(r.body));
    assertEquals(r.body.points, 28 + 14 + 65); assertEquals(r.body.bottles, 3); assertEquals(r.body.rejected, 1);
    assertEquals(r.body.items[3].rejection_reason, 'Botol masih berisi');
    assertEquals((await wallet(budi)).balance, before + 107);
    // dipakai ulang (orang yang sama / orang lain) → ditolak
    assertEquals((await app(budi, '/app/receipts', { qr })).body.code, 'RECEIPT_USED');
    assertEquals((await app(nicholas, '/app/receipts', { qr })).body.code, 'RECEIPT_USED');
    // isi diubah (berat dinaikkan) tanpa secret → tanda tangan tidak cocok
    const forged = qr.replace(encodeReceiptItems(items), encodeReceiptItems([{ ...items[0], weight_g: 29.9 }, ...items.slice(1)]));
    assertEquals((await app(budi, '/app/receipts', { qr: forged })).body.code, 'INVALID_QR');
    // secret mesin lain
    const wrong = await receiptQr(M2, SECRET, 'zzzzzzzzz1', items.slice(0, 1));
    assertEquals((await app(budi, '/app/receipts', { qr: wrong })).body.code, 'INVALID_QR');
    // ID acak sama di mesin LAIN tetap sah (unik per mesin)
    const other = await app(nicholas, '/app/receipts', { qr: await receiptQr(M, SECRET, 'a1b2c3d4e5', items.slice(1, 2)) });
    assertEquals(other.body.points, 14);
    const rec = await sql`select count(*)::int as n, sum(points)::int as p from public.receipts`;
    assertEquals(rec[0].n, 2); assertEquals(rec[0].p, 121);
    const flagged = await sql`select count(*)::int as n from public.deposits d join public.sessions s on s.id = d.session_id where s.end_reason = 'receipt' and d.flagged`;
    assertEquals(flagged[0].n, 0);
  });

  await t.step('kapasitas: penuh ≥ 95 %, normal lagi < 90 %', async () => {
    assertEquals((await device(M, SECRET, 'POST', '/device/heartbeat', { fill_percentage: 96 })).body.operational_status, 'full');
    assertEquals((await app(budi, '/app/sessions', { qr: await sessionQr(M, SECRET) })).body.code, 'MACHINE_FULL');
    assertEquals((await device(M, SECRET, 'POST', '/device/heartbeat', { fill_percentage: 92 })).body.operational_status, 'full');
    assertEquals((await device(M, SECRET, 'POST', '/device/heartbeat', { fill_percentage: 89 })).body.operational_status, 'active');
  });

  await t.step('RLS & hak akses: klien tidak bisa mengubah poin atau melihat data orang lain', async () => {
    const as = async (uid: string, fn: (tx: any) => Promise<any>): Promise<any> => {
      try {
        return await sql.begin(async (tx: any) => {
          await tx.unsafe(`set local role authenticated`);
          await tx.unsafe(`select set_config('request.jwt.claim.sub', '${uid}', true)`);
          const r = await fn(tx);
          throw { rollback: true, r };
        });
      } catch (e: any) {
        if (e?.rollback) return e.r;
        throw e;
      }
    };
    const denied = async (uid: string, q: string) => {
      try { await as(uid, (tx) => tx.unsafe(q)); return false; } catch { return true; }
    };
    const mine = await as(budi, (tx) => tx`select distinct user_id from public.deposits`);
    assertEquals(mine.length, 1); assertEquals(mine[0].user_id, budi);
    const wallets = await as(budi, (tx) => tx`select user_id from public.wallets`);
    assertEquals(wallets.length, 1);
    assert(await denied(budi, `update public.wallets set balance = 999999`));
    assert(await denied(budi, `insert into public.point_ledger (user_id, transaction_type, reference_id, points_change, balance_after) values ('${budi}', 'deposit', gen_random_uuid(), 100, 100)`));
    assert(await denied(budi, `update public.deposits set points = 120`));
    assert(await denied(budi, `select public.api_record_deposit(gen_random_uuid(), '{}'::jsonb, '{}'::jsonb)`));
    assert(await denied(budi, `select public._ledger_apply('${budi}', 'redeem', gen_random_uuid(), 5000, null, null)`));
    assert(await denied(budi, `select * from public.machine_secrets`));
    assert(await denied(budi, `select public.admin_adjust_points('${budi}', 500, 'saya mau poin gratis')`));
    assert(await denied(budi, `insert into public.admin_users (user_id) values ('${budi}')`));
    // Admin: perubahan manual wajib alasan & tercatat
    assert(await denied(adminId, `select public.admin_adjust_points('${budi}', 10, 'x')`));
    const adj = await as(adminId, (tx) => tx.unsafe(`select public.admin_adjust_points('${budi}', 10, 'Koreksi botol tidak terbaca 9 Des') as r`));
    assertEquals(adj[0].r.ok, true);
  });

  await t.step('ledger permanen: tidak bisa diubah atau dihapus, bahkan oleh server', async () => {
    let blocked = false;
    try { await sql`delete from public.point_ledger`; } catch { blocked = true; }
    assert(blocked);
    blocked = false;
    try { await sql`delete from public.deposits where status = 'success'`; } catch { blocked = true; }
    assert(blocked);
    await sql.begin(async (tx: any) => {
      await tx.unsafe(`set local role authenticated`);
      await tx.unsafe(`select set_config('request.jwt.claim.sub', '${adminId}', true)`);
      await tx.unsafe(`select public.admin_adjust_points('${budi}', 10, 'Koreksi botol tidak terbaca 9 Des')`);
    });
    const audit = await sql`select count(*)::int as n from public.admin_audit_log where action = 'adjust_points'`;
    assertEquals(audit[0].n, 1);
    // Saldo selalu = jumlah ledger
    const check = await sql`select w.user_id, w.balance, coalesce(sum(l.points_change), 0)::int as total
      from public.wallets w left join public.point_ledger l on l.user_id = w.user_id group by w.user_id, w.balance`;
    for (const r of check) assertEquals(r.balance, r.total);
  });

  await sql.end();
});
