/**
 * Format QR WasteUp (versi 1). TypeScript murni — dipakai server & aplikasi.
 *
 * QR SESI (di LCD mesin, berganti tiap 30 detik, tidak memuat data pengguna):
 *   WU1.S.<machine_code>.<window>.<sig>
 *   window = floor(unix_detik / 30)
 *   sig    = 32 hex pertama dari HMAC-SHA256(secret_mesin, "S|<machine_code>|<window>")
 *
 * QR KLAIM (sesi tanpa aplikasi, berlaku 2 menit, sekali klaim):
 *   WU1.C.<machine_code>.<device_session_id>.<expires_unix>.<sig>
 *   sig    = 32 hex pertama dari HMAC-SHA256(secret_mesin, "C|<machine_code>|<device_session_id>|<expires_unix>")
 *
 * QR STRUK (mesin TIDAK perlu terhubung ke aplikasi atau internet saat setor):
 *   WU1.R.<machine_code>.<receipt_id>.<items>.<sig>
 *   receipt_id = 10 karakter acak [0-9a-z] dibuat mesin (esp_random) untuk setiap struk
 *   items      = botol yang DITERIMA mesin, dipisah "_", maks 20:  <ml>-<dg>-<f>
 *                ml = volume (ml) basis 36, dg = berat dalam 0,1 gram basis 36,
 *                f  = A PET+barcode | B PET+ToF | C HDPE+barcode | D HDPE+ToF
 *   sig        = 32 hex pertama dari HMAC-SHA256(secret_mesin, "R|<machine_code>|<receipt_id>|<items>")
 *   Poin TIDAK ada di QR: server menghitung ulang poin dari data botol dengan rumus points.ts.
 *   Satu receipt_id hanya bisa diklaim sekali per mesin.
 *
 * Ketiga jenis QR SENGAJA berbeda awalan (S, C, R) agar fungsinya tidak tercampur.
 */

export const QR_WINDOW_SECONDS = 30;
export const CLAIM_TTL_SECONDS = 120;

export const RECEIPT_MAX_ITEMS = 20;

export interface ReceiptItem { volume_ml: number; weight_g: number; material: 'PET' | 'HDPE'; barcode_read: boolean }

export type ParsedQr =
  | { kind: 'session'; machineCode: string; window: number; sig: string; raw: string }
  | { kind: 'claim'; machineCode: string; deviceSessionId: string; expiresAt: number; sig: string; raw: string }
  | { kind: 'receipt'; machineCode: string; receiptId: string; itemsRaw: string; items: ReceiptItem[]; sig: string; raw: string };

const MACHINE = '(WST-[A-Z]{3}-[0-9]{4})';
const SIG = '([0-9a-f]{32})';
const SESSION_RE = new RegExp(`^WU1\\.S\\.${MACHINE}\\.([0-9]{1,12})\\.${SIG}$`);
const CLAIM_RE = new RegExp(`^WU1\\.C\\.${MACHINE}\\.([A-Za-z0-9]{4,24})\\.([0-9]{9,11})\\.${SIG}$`);
const ITEM = '[0-9a-z]{1,3}-[0-9a-z]{1,3}-[A-D]';
const RECEIPT_RE = new RegExp(`^WU1\\.R\\.${MACHINE}\\.([0-9a-z]{10})\\.(${ITEM}(?:_${ITEM}){0,${RECEIPT_MAX_ITEMS - 1}})\\.${SIG}$`);
const FLAG: Record<string, { material: 'PET' | 'HDPE'; barcode_read: boolean }> = {
  A: { material: 'PET', barcode_read: true }, B: { material: 'PET', barcode_read: false },
  C: { material: 'HDPE', barcode_read: true }, D: { material: 'HDPE', barcode_read: false },
};

/** Urai daftar botol pada QR struk. null bila ada nilai yang tidak masuk akal. */
export function decodeReceiptItems(itemsRaw: string): ReceiptItem[] | null {
  const out: ReceiptItem[] = [];
  for (const part of itemsRaw.split('_')) {
    const [ml36, dg36, f] = part.split('-');
    const ml = parseInt(ml36, 36), dg = parseInt(dg36, 36);
    if (!Number.isFinite(ml) || !Number.isFinite(dg) || ml < 50 || ml > 5000 || dg < 1 || !FLAG[f]) return null;
    out.push({ volume_ml: ml, weight_g: dg / 10, ...FLAG[f] });
  }
  return out.length >= 1 && out.length <= RECEIPT_MAX_ITEMS ? out : null;
}

/** Kebalikan decodeReceiptItems — dipakai firmware/simulator dan uji. */
export function encodeReceiptItems(items: ReceiptItem[]): string {
  return items.map((b) => {
    const f = b.material === 'HDPE' ? (b.barcode_read ? 'C' : 'D') : (b.barcode_read ? 'A' : 'B');
    return `${Math.round(b.volume_ml).toString(36)}-${Math.round(b.weight_g * 10).toString(36)}-${f}`;
  }).join('_');
}

export function receiptSigMessage(machineCode: string, receiptId: string, itemsRaw: string): string {
  return `R|${machineCode}|${receiptId}|${itemsRaw}`;
}

/** Mengembalikan null untuk QR apa pun yang bukan QR WasteUp yang sah secara format. */
export function parseWasteUpQr(text: string): ParsedQr | null {
  const raw = (text ?? '').trim();
  if (raw.length > 320) return null;
  let m = SESSION_RE.exec(raw);
  if (m) return { kind: 'session', machineCode: m[1], window: Number(m[2]), sig: m[3], raw };
  m = CLAIM_RE.exec(raw);
  if (m) return { kind: 'claim', machineCode: m[1], deviceSessionId: m[2], expiresAt: Number(m[3]), sig: m[4], raw };
  m = RECEIPT_RE.exec(raw);
  if (m) {
    const items = decodeReceiptItems(m[3]);
    return items ? { kind: 'receipt', machineCode: m[1], receiptId: m[2], itemsRaw: m[3], items, sig: m[4], raw } : null;
  }
  return null;
}

export function sessionSigMessage(machineCode: string, window: number): string {
  return `S|${machineCode}|${window}`;
}

export function claimSigMessage(machineCode: string, deviceSessionId: string, expiresAt: number): string {
  return `C|${machineCode}|${deviceSessionId}|${expiresAt}`;
}

export function currentWindow(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / QR_WINDOW_SECONDS);
}
