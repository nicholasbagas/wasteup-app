// Generator QR struk WasteUp per botol (halaman web mandiri).
// Memakai file yang SAMA dengan server: format QR (qrformat.ts), rumus poin (points.ts), HMAC (crypto.ts).
// Build: node tools/qr-generator/build.mjs  → dist-qr/index.html
import qrcode from 'qrcode-generator';
import {
  encodeReceiptItems, receiptSigMessage, parseWasteUpQr, RECEIPT_MAX_ITEMS, type ReceiptItem,
} from '../../supabase/functions/_shared/qrformat';
import { evaluateDeposit } from '../../supabase/functions/_shared/points';
import { hmacSha256Hex } from '../../supabase/functions/_shared/crypto';

type Mat = 'PET' | 'HDPE';
interface Bottle { label: string; ml: number; g: number; material: Mat; barcode: boolean; qty: number }
interface Ticket { no: number; machine: string; rid: string; items: ReceiptItem[]; raw: string; used: boolean }

const PRESETS: Omit<Bottle, 'qty'>[] = [
  { label: 'Air mineral 330 ml', ml: 330, g: 12, material: 'PET', barcode: true },
  { label: 'Air mineral 600 ml', ml: 600, g: 18, material: 'PET', barcode: true },
  { label: 'Teh 500 ml, tak dikenali kamera', ml: 500, g: 20, material: 'PET', barcode: false },
  { label: 'Air mineral 1.500 ml', ml: 1500, g: 32, material: 'PET', barcode: true },
  { label: 'Botol HDPE 1.000 ml', ml: 1000, g: 38, material: 'HDPE', barcode: true },
  { label: 'Masih berisi (uji tolak)', ml: 600, g: 400, material: 'PET', barcode: true },
];
const MACHINE_RE = /^WST-[A-Z]{3}-[0-9]{4}$/;
const ZERO_SIG = '0'.repeat(32);
const STORE = 'wasteup-qr-gen-v1';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fmt = (n: number) => n.toLocaleString('id-ID');

let bottles: Bottle[] = [];
let tickets: Ticket[] = [];
let signMode: 'demo' | 'real' = 'demo';
let groupMode: 'per' | 'all' = 'per';
let cur = 0;
let anatIdx = 0;

// ---------- util ----------
function randomId(): string {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
  let out = '';
  while (out.length < 10) {
    const buf = crypto.getRandomValues(new Uint8Array(16));
    for (const b of buf) if (b < 252 && out.length < 10) out += chars[b % 36];
  }
  return out;
}
const toItem = (b: Bottle): ReceiptItem => ({ volume_ml: b.ml, weight_g: Math.round(b.g * 10) / 10, material: b.material, barcode_read: b.barcode });
function estimate(it: ReceiptItem) {
  return evaluateDeposit({
    weight_g: it.weight_g, volume_ml: it.volume_ml, barcode_read: it.barcode_read, material: it.material,
    metal_detected: false, device_accepted: true, product: null, campaign_multiplier: 1,
  });
}
function qrSvg(text: string): string {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount(), m = 3; // zona tenang 3 modul
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR struk"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function toast(msg: string) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout((toast as any).h); (toast as any).h = setTimeout(() => t.classList.remove('on'), 1800);
}
async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast('Teks QR disalin'); }
  catch { toast('Tidak bisa menyalin di sini'); }
}
function machineCode(): string {
  const v = $<HTMLSelectElement>('mc').value;
  return v === 'custom' ? $<HTMLInputElement>('mcc').value.trim().toUpperCase() : v;
}
function secretHex(): string { return $<HTMLInputElement>('sec').value.trim().toLowerCase(); }
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ bottles, mc: $<HTMLSelectElement>('mc').value, mcc: $<HTMLInputElement>('mcc').value, groupMode })); } catch { /* boleh gagal */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!s) return;
    if (Array.isArray(s.bottles)) bottles = s.bottles.filter((b: Bottle) => b && typeof b.ml === 'number' && typeof b.g === 'number').slice(0, 50);
    if (typeof s.mc === 'string') $<HTMLSelectElement>('mc').value = s.mc;
    if (typeof s.mcc === 'string') $<HTMLInputElement>('mcc').value = s.mcc;
    if (s.groupMode === 'all') groupMode = 'all';
  } catch { /* abaikan */ }
}

// ---------- panel ----------
function setPressed(a: string, b: string, first: boolean) {
  $(a).setAttribute('aria-pressed', String(first)); $(b).setAttribute('aria-pressed', String(!first));
}
function renderSign() {
  setPressed('sgDemo', 'sgReal', signMode === 'demo');
  $('secBox').hidden = signMode === 'demo';
  $('sgNote').textContent = signMode === 'demo'
    ? 'Tanda tangan diisi nol. Hanya diterima APK Mode Demo, akan ditolak server sungguhan.'
    : 'QR ditandatangani HMAC-SHA256 dengan secret mesin, sama seperti firmware. Diterima server bila secret dan kode mesin cocok.';
}
function renderList() {
  const total = bottles.reduce((s, b) => s + b.qty, 0);
  $('list').innerHTML = bottles.map((b, i) => {
    const e = estimate(toItem(b));
    const pts = e.accepted ? `±${e.points} poin` : `ditolak: ${esc(e.rejection_reason ?? '')}`;
    return `<li><div>${esc(b.label)}<small>${fmt(b.ml)} ml · ${fmt(b.g)} g · ${b.material} · ${b.barcode ? 'dikenali' : 'tak dikenali'} · ${pts}</small></div>
      <div class="qty"><button type="button" data-dec="${i}" aria-label="Kurangi">−</button><b>${b.qty}</b><button type="button" data-inc="${i}" aria-label="Tambah">+</button></div>
      <button type="button" class="x" data-del="${i}" aria-label="Hapus">×</button></li>`;
  }).join('');
  $<HTMLButtonElement>('gen').textContent = total ? `Buat QR (${total} botol)` : 'Buat QR';
  setPressed('mPer', 'mAll', groupMode === 'per');
  save();
}
function addBottle(b: Omit<Bottle, 'qty'>, qty: number) {
  const same = bottles.find((x) => x.ml === b.ml && x.g === b.g && x.material === b.material && x.barcode === b.barcode && x.label === b.label);
  if (same) same.qty = Math.min(100, same.qty + qty); else bottles.push({ ...b, qty });
  renderList();
}
function addCustom() {
  const ml = Math.round(Number($<HTMLInputElement>('ml').value));
  const g = Math.round(Number($<HTMLInputElement>('g').value) * 10) / 10;
  const qty = Math.round(Number($<HTMLInputElement>('n').value));
  const material = $<HTMLSelectElement>('mat').value as Mat;
  const barcode = $<HTMLSelectElement>('bc').value === '1';
  const err = $('addErr');
  if (!(ml >= 50 && ml <= 5000)) { err.innerHTML = '<p class="err">Volume harus 50–5.000 ml.</p>'; return; }
  if (!(g >= 0.1 && g <= 4000)) { err.innerHTML = '<p class="err">Berat harus 0,1–4.000 gram.</p>'; return; }
  if (!(qty >= 1 && qty <= 100)) { err.innerHTML = '<p class="err">Jumlah harus 1–100.</p>'; return; }
  err.innerHTML = '';
  addBottle({ label: `Botol ${material} ${fmt(ml)} ml`, ml, g, material, barcode }, qty);
}

// ---------- generate ----------
async function sign(code: string, rid: string, itemsRaw: string): Promise<string> {
  if (signMode === 'demo') return ZERO_SIG;
  return (await hmacSha256Hex(secretHex(), receiptSigMessage(code, rid, itemsRaw))).slice(0, 32);
}
async function generate() {
  const err = $('genErr');
  err.innerHTML = '';
  const code = machineCode();
  if (!MACHINE_RE.test(code)) { err.innerHTML = '<p class="err">Kode mesin harus berformat WST-ABC-1234.</p>'; return; }
  if (signMode === 'real') {
    const s = secretHex();
    if (!/^[0-9a-f]+$/.test(s) || s.length < 32 || s.length % 2) { err.innerHTML = '<p class="err">Secret harus berupa hex (minimal 32 karakter, jumlah genap).</p>'; return; }
    if (!crypto?.subtle) { err.innerHTML = '<p class="err">Browser ini tidak menyediakan Web Crypto, jadi HMAC tidak bisa dihitung.</p>'; return; }
  }
  const items: ReceiptItem[] = [];
  for (const b of bottles) for (let i = 0; i < b.qty; i++) items.push(toItem(b));
  if (!items.length) { err.innerHTML = '<p class="err">Tambahkan minimal satu botol dulu.</p>'; return; }
  const groups: ReceiptItem[][] = groupMode === 'per'
    ? items.map((x) => [x])
    : Array.from({ length: Math.ceil(items.length / RECEIPT_MAX_ITEMS) }, (_, i) => items.slice(i * RECEIPT_MAX_ITEMS, (i + 1) * RECEIPT_MAX_ITEMS));
  const out: Ticket[] = [];
  try {
    for (const g of groups) {
      const rid = randomId();
      const itemsRaw = encodeReceiptItems(g);
      const raw = `WU1.R.${code}.${rid}.${itemsRaw}.${await sign(code, rid, itemsRaw)}`;
      if (!parseWasteUpQr(raw)) throw new Error('format');
      out.push({ no: out.length + 1, machine: code, rid, items: g, raw, used: false });
    }
  } catch {
    err.innerHTML = '<p class="err">QR gagal dibuat. Periksa kembali data botol dan secret.</p>'; return;
  }
  tickets = out;
  anatIdx = 0;
  renderTickets();
  if (matchMedia('(max-width: 900px)').matches) $('sum').scrollIntoView({ behavior: 'smooth' });
}

// ---------- tickets ----------
function itemRows(items: ReceiptItem[]) {
  return items.map((it) => {
    const e = estimate(it);
    const name = `${fmt(it.volume_ml)} ml ${it.material} · ${fmt(it.weight_g)} g${it.barcode_read ? '' : ' · tak dikenali'}`;
    return e.accepted
      ? `<li><span>${name}</span><span>±${e.points} poin</span></li>`
      : `<li class="rej"><span>${name}</span><span>${esc(e.rejection_reason ?? 'Ditolak')}</span></li>`;
  }).join('');
}
const ticketPoints = (t: Ticket) => t.items.reduce((s, it) => s + estimate(it).points, 0);
function renderTickets() {
  const has = tickets.length > 0;
  renderAnat();
  $('empty').hidden = has; $('sum').hidden = !has;
  $('sumQr').textContent = fmt(tickets.length);
  $('sumB').textContent = fmt(tickets.reduce((s, t) => s + t.items.length, 0));
  $('sumP').textContent = `±${fmt(tickets.reduce((s, t) => s + ticketPoints(t), 0))}`;
  $('grid').innerHTML = tickets.map((t, i) => `
    <article class="tk${t.used ? ' used' : ''}" data-open="${i}" tabindex="0" aria-label="QR ${t.no}, buka mode scan">
      <header><span class="no">No. ${t.no}</span><span>${esc(t.machine)}</span></header>
      <div class="qr">${qrSvg(t.raw)}</div>
      <span class="stamp">SUDAH DI-SCAN</span>
      <ul class="it">${itemRows(t.items)}</ul>
      <footer><span>ID ${esc(t.rid)}${signMode === 'demo' && t.raw.endsWith(ZERO_SIG) ? ' · demo' : ''}</span><span style="display:flex;gap:4px"><button type="button" data-anat="${i}">Bedah isi</button><button type="button" data-copy="${i}">Salin</button></span></footer>
    </article>`).join('');
}


// ---------- bedah isi QR (untuk juri) ----------
const FLAG: Record<string, string> = {
  A: 'PET, dikenali kamera', B: 'PET, tidak dikenali', C: 'HDPE, dikenali kamera', D: 'HDPE, tidak dikenali',
};
const COLORS = { ver: '#7D978A', kind: '#5B8DEF', mc: '#2FB866', rid: '#C084FC', items: '#E8B43A', sig: '#FF7A6B' };
function renderAnat() {
  const box = $('anat');
  if (!tickets.length) { box.hidden = true; return; }
  anatIdx = Math.max(0, Math.min(tickets.length - 1, anatIdx));
  const t = tickets[anatIdx];
  const parts = t.raw.split('.');
  const [ver, kind, mc, rid] = parts;
  const sig = parts[parts.length - 1];
  const itemsRaw = parts.slice(4, -1).join('.');
  const seg = (txt: string, c: string) => `<span style="background:${c}33;color:${c};box-shadow:inset 0 -2px 0 ${c}">${esc(txt)}</span>`;
  const dot = '<i>.</i>';
  const raw = [seg(ver, COLORS.ver), seg(kind, COLORS.kind), seg(mc, COLORS.mc), seg(rid, COLORS.rid), seg(itemsRaw, COLORS.items), seg(sig, COLORS.sig)].join(dot);
  const isDemo = sig === ZERO_SIG;
  const li = (c: string, title: string, val: string, desc: string) => `<li style="--c:${c}"><div><b>${title}</b> · <code>${esc(val)}</code><br>${desc}</div></li>`;
  const rows = t.items.map((it, i) => {
    const code = itemsRaw.split('_')[i] ?? '';
    const [mlC, gC, f] = code.split('-');
    const e = estimate(it);
    const w = e.weight_used_g ?? it.weight_g;
    const base = (w * 1 + (it.volume_ml / 100) * 2) * e.barcode_factor;
    const capNote = e.accepted && w < it.weight_g ? ` (berat dihitung maks. ${fmt(w)} g sesuai kelas ukuran)` : '';
    const formula = e.accepted
      ? `(${fmt(w)} g + ${fmt(it.volume_ml)} ml ÷ 100 × 2) × ${String(e.barcode_factor).replace('.', ',')} = ${fmt(Math.round(base * 10) / 10)} → <b>${e.points} poin</b>${capNote}`
      : `<span style="color:var(--red)">Ditolak: ${esc(e.rejection_reason ?? '')} → 0 poin</span>`;
    return `<tr><td><code>${esc(code)}</code></td><td>${esc(mlC ?? '')} → ${fmt(it.volume_ml)} ml<br>${esc(gC ?? '')} → ${Math.round(it.weight_g * 10)} ÷ 10 = ${fmt(it.weight_g)} g<br>${esc(f ?? '')} → ${FLAG[f ?? ''] ?? '?'}</td><td>${formula}</td></tr>`;
  }).join('');
  box.hidden = false;
  box.innerHTML = `
    <span class="kick">Bedah isi QR</span>
    <h2>Apa isi QR No. ${t.no}?</h2>
    <p class="hint">Kamera HP membaca QR menjadi teks di bawah ini. Setiap warna adalah satu bagian. ${tickets.length > 1 ? 'Tekan <b>Bedah isi</b> di struk lain untuk melihat isinya.' : ''}</p>
    <div class="raw" aria-label="Teks QR">${raw}</div>
    <ul class="parts">
      ${li(COLORS.ver, 'Versi format', ver, 'WU1 = format QR WasteUp versi 1. QR lain yang bukan WasteUp langsung ditolak aplikasi.')}
      ${li(COLORS.kind, 'Jenis QR', kind, 'R = struk setoran (receipt) dari layar mesin.')}
      ${li(COLORS.mc, 'Kode mesin', mc, 'Menunjukkan mesin mana yang menerima botol. Server memakai kode ini untuk mengambil kunci rahasia mesin.')}
      ${li(COLORS.rid, 'ID struk acak', rid, '10 karakter acak. Server hanya menerima satu klaim untuk setiap pasangan mesin + ID ini.')}
      ${li(COLORS.items, 'Daftar botol', itemsRaw.length > 28 ? itemsRaw.slice(0, 26) + '…' : itemsRaw, 'Setiap botol ditulis <code>volume-berat-kode</code> dalam angka basis 36 (0–9 lalu a–z) supaya QR tetap kecil. Berat ditulis dalam satuan 0,1 gram. Lihat tabel di bawah. Tidak ada angka poin di sini.')}
      ${li(COLORS.sig, 'Tanda tangan', sig.slice(0, 12) + '…', isDemo
        ? 'Di halaman ini masih nol (Mode Demo), hanya diterima APK demo. Mesin sungguhan mengisinya dengan HMAC-SHA256 dari kunci rahasia mesin.'
        : 'HMAC-SHA256 dari kode mesin, ID, dan daftar botol dengan kunci rahasia mesin. Isi QR diubah sedikit saja, tanda tangan jadi tidak cocok.')}
    </ul>
    <div class="calc">
      <b style="color:var(--ink)">Cara server menghitung poin</b>
      <span class="f">poin = (berat gram × 1 + volume ml ÷ 100 × 2) × faktor pengenalan</span>
      Faktor pengenalan 1 bila botol dikenali kamera, 0,5 bila tidak. Hasil dibulatkan, 1–120 poin per botol. Botol yang ditolak (misalnya masih berisi) mendapat 0 poin.
      <table><thead><tr><th>Kode botol</th><th>Arti</th><th>Hitungan</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
}
function quickSample() {
  $<HTMLSelectElement>('mc').value = 'WST-SBY-0001';
  $('mcx').hidden = true;
  signMode = 'demo'; renderSign();
  bottles = [
    { ...PRESETS[1], qty: 1 },
    { ...PRESETS[3], qty: 1 },
    { ...PRESETS[2], qty: 1 },
    { ...PRESETS[5], qty: 1 },
  ];
  groupMode = 'all';
  renderList();
  anatIdx = 0;
  void generate().then(() => { if (tickets.length) $('sum').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
}

// ---------- scan dialog ----------
function showScan(i: number) {
  if (!tickets.length) return;
  cur = Math.max(0, Math.min(tickets.length - 1, i));
  const t = tickets[cur];
  $('dTitle').textContent = `QR ${cur + 1} dari ${tickets.length} · ${t.machine}`;
  $('dQr').innerHTML = qrSvg(t.raw);
  const pts = ticketPoints(t);
  $('dInfo').textContent = `${t.items.length} botol · ±${pts} poin (perkiraan) · ID struk ${t.rid}${t.used ? ' · sudah ditandai di-scan' : ''}`;
  $<HTMLButtonElement>('dPrev').disabled = cur === 0;
  $<HTMLButtonElement>('dNext').disabled = cur === tickets.length - 1;
  $('dUsed').textContent = t.used ? 'Batalkan tanda' : 'Tandai sudah di-scan';
  const d = $<HTMLDialogElement>('dlg');
  if (!d.open) d.showModal();
}

// ---------- checker ----------
async function check() {
  const raw = $<HTMLTextAreaElement>('chk').value.trim();
  const out = $('chkOut');
  if (!raw) { out.textContent = 'Hasil pemeriksaan muncul di sini.'; return; }
  const p = parseWasteUpQr(raw);
  if (!p) { out.textContent = '✗ Bukan QR WasteUp yang sah secara format.'; return; }
  if (p.kind !== 'receipt') { out.textContent = `QR ${p.kind === 'session' ? 'sesi' : 'klaim'} (mode lama) untuk mesin ${p.machineCode}. Bukan QR struk.`; return; }
  const lines = [`✓ QR struk · mesin ${p.machineCode} · ID ${p.receiptId}`, `${p.items.length} botol:`];
  let tot = 0;
  p.items.forEach((it, i) => {
    const e = estimate(it); tot += e.points;
    lines.push(`  ${i + 1}. ${it.volume_ml} ml ${it.material} ${it.weight_g} g ${it.barcode_read ? 'dikenali' : 'tak dikenali'} → ${e.accepted ? '±' + e.points + ' poin' : 'ditolak: ' + e.rejection_reason}`);
  });
  lines.push(`Total perkiraan: ±${tot} poin`);
  if (p.sig === ZERO_SIG) lines.push('Tanda tangan nol: hanya untuk Mode Demo.');
  else if (signMode === 'real' && /^[0-9a-f]{32,}$/.test(secretHex()) && crypto?.subtle) {
    const exp = (await hmacSha256Hex(secretHex(), receiptSigMessage(p.machineCode, p.receiptId, p.itemsRaw))).slice(0, 32);
    lines.push(exp === p.sig ? '✓ Tanda tangan cocok dengan secret yang diisi.' : '✗ Tanda tangan TIDAK cocok dengan secret yang diisi.');
  } else lines.push('Isi secret mesin (mode Secret mesin) untuk memeriksa tanda tangan.');
  out.textContent = lines.join('\n');
}

// ---------- wiring ----------
{
  if (window.top === window) document.body.classList.add('standalone');
  load();
  $('presets').innerHTML = PRESETS.map((p, i) => `<button type="button" class="chip" data-preset="${i}">+ ${esc(p.label)}</button>`).join('');
  $('mcx').hidden = $<HTMLSelectElement>('mc').value !== 'custom';
  renderSign(); renderList(); renderTickets();

  $('presets').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-preset]');
    if (b) addBottle(PRESETS[Number(b.dataset.preset)], 1);
  });
  $('list').addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el) return;
    const i = Number(el.dataset.inc ?? el.dataset.dec ?? el.dataset.del);
    if (el.dataset.inc) bottles[i].qty = Math.min(100, bottles[i].qty + 1);
    else if (el.dataset.dec) { bottles[i].qty -= 1; if (bottles[i].qty < 1) bottles.splice(i, 1); }
    else if (el.dataset.del) bottles.splice(i, 1);
    renderList();
  });
  $('add').addEventListener('click', addCustom);
  $('quick').addEventListener('click', quickSample);
  $('introHide').addEventListener('click', () => {
    const body = $('introBody'); body.hidden = !body.hidden;
    $('introHide').setAttribute('aria-expanded', String(!body.hidden));
    $('introHide').textContent = body.hidden ? 'Tampilkan penjelasan' : 'Sembunyikan penjelasan';
  });
  $('mc').addEventListener('change', () => { $('mcx').hidden = $<HTMLSelectElement>('mc').value !== 'custom'; save(); });
  $('mcc').addEventListener('input', save);
  $('sgDemo').addEventListener('click', () => { signMode = 'demo'; renderSign(); });
  $('sgReal').addEventListener('click', () => { signMode = 'real'; renderSign(); $('sec').focus(); });
  $('mPer').addEventListener('click', () => { groupMode = 'per'; renderList(); });
  $('mAll').addEventListener('click', () => { groupMode = 'all'; renderList(); });
  $('f').addEventListener('submit', (e) => { e.preventDefault(); void generate(); });
  $('regen').addEventListener('click', () => void generate());
  $('scanAll').addEventListener('click', () => showScan(tickets.findIndex((t) => !t.used) >= 0 ? tickets.findIndex((t) => !t.used) : 0));
  $('print').addEventListener('click', () => { try { window.print(); } catch { toast('Cetak tidak tersedia di sini'); } });
  $('grid').addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]');
    if (c) { e.stopPropagation(); void copy(tickets[Number(c.dataset.copy)].raw); return; }
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-anat]');
    if (a) { e.stopPropagation(); anatIdx = Number(a.dataset.anat); renderAnat(); $('anat').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const o = (e.target as HTMLElement).closest<HTMLElement>('[data-open]');
    if (o) showScan(Number(o.dataset.open));
  });
  $('grid').addEventListener('keydown', (e) => {
    const o = (e.target as HTMLElement).closest<HTMLElement>('[data-open]');
    if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showScan(Number(o.dataset.open)); }
  });
  $('dClose').addEventListener('click', () => $<HTMLDialogElement>('dlg').close());
  $('dPrev').addEventListener('click', () => showScan(cur - 1));
  $('dNext').addEventListener('click', () => showScan(cur + 1));
  $('dUsed').addEventListener('click', () => {
    const t = tickets[cur]; t.used = !t.used; renderTickets();
    if (t.used && cur < tickets.length - 1) showScan(cur + 1); else showScan(cur);
  });
  $('dlg').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') showScan(cur + 1);
    if (e.key === 'ArrowLeft') showScan(cur - 1);
  });
  $('chk').addEventListener('input', () => void check());
}
