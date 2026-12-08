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
 * Kedua jenis QR SENGAJA berbeda awalan (S vs C) agar fungsinya tidak tercampur.
 */

export const QR_WINDOW_SECONDS = 30;
export const CLAIM_TTL_SECONDS = 120;

export type ParsedQr =
  | { kind: 'session'; machineCode: string; window: number; sig: string; raw: string }
  | { kind: 'claim'; machineCode: string; deviceSessionId: string; expiresAt: number; sig: string; raw: string };

const MACHINE = '(WST-[A-Z]{3}-[0-9]{4})';
const SIG = '([0-9a-f]{32})';
const SESSION_RE = new RegExp(`^WU1\\.S\\.${MACHINE}\\.([0-9]{1,12})\\.${SIG}$`);
const CLAIM_RE = new RegExp(`^WU1\\.C\\.${MACHINE}\\.([A-Za-z0-9]{4,24})\\.([0-9]{9,11})\\.${SIG}$`);

/** Mengembalikan null untuk QR apa pun yang bukan QR WasteUp yang sah secara format. */
export function parseWasteUpQr(text: string): ParsedQr | null {
  const raw = (text ?? '').trim();
  if (raw.length > 120) return null;
  let m = SESSION_RE.exec(raw);
  if (m) return { kind: 'session', machineCode: m[1], window: Number(m[2]), sig: m[3], raw };
  m = CLAIM_RE.exec(raw);
  if (m) return { kind: 'claim', machineCode: m[1], deviceSessionId: m[2], expiresAt: Number(m[3]), sig: m[4], raw };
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
