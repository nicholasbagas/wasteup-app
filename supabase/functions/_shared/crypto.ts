/** HMAC-SHA256 & SHA-256 dengan Web Crypto (tersedia di Deno, Node ≥ 20, dan ESP32 via mbedtls). */

const enc = new TextEncoder();

/** Salin ke ArrayBuffer biasa (WebCrypto menolak SharedArrayBuffer di tipe TS terbaru). */
function toBuf(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(b.byteLength));
  out.set(b);
  return out;
}

export function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (!/^([0-9a-f]{2})*$/i.test(hex)) throw new Error('hex tidak valid');
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

export function bytesToHex(b: ArrayBuffer | Uint8Array): string {
  return Array.from(b instanceof Uint8Array ? b : new Uint8Array(b))
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacSha256Hex(secretHex: string, message: string | Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', hexToBytes(secretHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const data = toBuf(typeof message === 'string' ? enc.encode(message) : message);
  return bytesToHex(await crypto.subtle.sign('HMAC', key, data));
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = toBuf(typeof data === 'string' ? enc.encode(data) : data);
  return bytesToHex(await crypto.subtle.digest('SHA-256', bytes));
}

/** Perbandingan waktu-konstan untuk string hex. */
export function safeEqualHex(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export function randomSecretHex(bytes = 32): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}

/**
 * Pesan kanonik yang ditandatangani mesin untuk setiap request:
 *   <METHOD>\n<path>\n<timestamp>\n<sha256_hex(body)>
 * path = bagian setelah /functions/v1/api, mis. "/device/deposits".
 * Header: X-Machine-Code, X-Timestamp (unix detik), X-Signature (hex 64).
 */
export function canonicalRequest(method: string, path: string, timestamp: string, bodySha256Hex: string): string {
  return `${method.toUpperCase()}\n${path}\n${timestamp}\n${bodySha256Hex}`;
}
