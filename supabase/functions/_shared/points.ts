/**
 * WasteUp — aturan penilaian botol & rumus poin (SATU sumber kebenaran).
 *
 * Dipakai oleh:
 *  - Edge Function `api` (server, otoritatif) saat menerima POST /device/deposits
 *  - Mode DEMO di aplikasi (simulasi lokal, tidak pernah menyentuh saldo produksi)
 *  - Unit test (tests/points.test.ts)
 *
 * File ini harus tetap TypeScript murni: tanpa API Deno, Node, atau React Native.
 *
 * Rumus WasteUp Smart Lid v2:
 *   poin = (gram × 1 + ml / 100 × 2) × faktor barcode × pengali kampanye
 *   faktor barcode = 1 (barcode terbaca) | 0,5 (tidak terbaca, ukuran dari ToF)
 *   dibulatkan, batas 1–120 per botol; botol ditolak = 0.
 */

export const POINT_RULES = {
  gramWeight: 1,
  per100Ml: 2,
  barcodeFactor: 1,
  noBarcodeFactor: 0.5,
  minPoints: 1,
  maxPoints: 120,
  minWeightG: 5,
  /** Berat dihitung maksimal berat kosong produk × 1,2. */
  emptyWeightTolerance: 1.2,
  /** Lebih dari berat kosong × 3 (atau batas kelas × 2,5) dianggap masih berisi. */
  filledFactorProduct: 3,
  filledFactorClass: 2.5,
  maxBottlesPerSession: 50,
  maxCampaignMultiplier: 5,
  acceptedMaterials: ['PET', 'HDPE'] as const,
} as const;

/**
 * Batas berat per kelas volume, dipakai bila barcode tidak dikenali di tabel products.
 * Nilai awal ini adalah ASUMSI (berat botol PET umum + kelonggaran) dan perlu
 * dikalibrasi dengan botol merek lokal yang ditimbang sungguhan.
 */
export const WEIGHT_CLASS_CAPS: ReadonlyArray<{ maxMl: number; capG: number; label: string }> = [
  { maxMl: 400, capG: 20, label: '≤ 400 ml' },
  { maxMl: 700, capG: 30, label: '401–700 ml' },
  { maxMl: 1100, capG: 40, label: '701–1.100 ml' },
  { maxMl: 1600, capG: 50, label: '1.101–1.600 ml' },
  { maxMl: 5000, capG: 90, label: '> 1.600 ml' },
];

export type Material = 'PET' | 'HDPE' | 'OTHER' | 'UNKNOWN';

/** Kode penolakan yang dikirim firmware (rejection_code) atau ditetapkan server. */
export const REJECTION_REASONS: Record<string, string> = {
  METAL: 'Logam terdeteksi',
  MATERIAL: 'Bahan botol tidak diterima',
  SIZE_UNKNOWN: 'Ukuran botol tidak dikenali',
  NOT_EMPTY: 'Botol masih berisi',
  WEIGHT_UNREADABLE: 'Berat tidak terbaca',
  UNDERWEIGHT: 'Berat di bawah 5 gram',
  BIN_FULL: 'Tong penuh',
  SESSION_LIMIT: 'Batas 50 botol per sesi tercapai',
  TIMEOUT: 'Botol tidak diambil dalam 20 detik',
  DEVICE_REJECTED: 'Ditolak oleh mesin',
};

export interface ProductInfo {
  id?: string;
  barcode?: string;
  product_name?: string;
  material: 'PET' | 'HDPE';
  volume_ml: number;
  empty_weight_g: number;
}

export interface DepositInput {
  /** Berat terukur load cell (gram). null = tidak terbaca. */
  weight_g: number | null;
  /** Volume dari tabel produk (barcode) atau estimasi diameter ToF (ml). */
  volume_ml: number | null;
  barcode_read: boolean;
  material: Material;
  metal_detected: boolean;
  /** Keputusan mesin. Mesin boleh menolak; server tidak pernah menerima yang ditolak mesin. */
  device_accepted: boolean;
  device_rejection_code?: string | null;
  /** Data produk dari tabel products bila barcode dikenali. */
  product?: ProductInfo | null;
  campaign_multiplier?: number;
}

export interface DepositEvaluation {
  accepted: boolean;
  points: number;
  rejection_code: string | null;
  rejection_reason: string | null;
  weight_used_g: number | null;
  volume_ml: number | null;
  material: Material;
  barcode_factor: number;
  campaign_multiplier: number;
  /** Penanda untuk pemeriksaan admin (bukan penolakan). */
  flagged: boolean;
  flag_reason: string | null;
}

export function weightClassCap(volumeMl: number): number {
  for (const c of WEIGHT_CLASS_CAPS) if (volumeMl <= c.maxMl) return c.capG;
  return WEIGHT_CLASS_CAPS[WEIGHT_CLASS_CAPS.length - 1].capG;
}

/** Pembulatan setengah ke atas yang stabil terhadap galat floating point. */
export function roundPoints(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

/** Rumus inti. Tidak memeriksa penolakan — gunakan evaluateDeposit untuk alur lengkap. */
export function computePoints(weightUsedG: number, volumeMl: number, barcodeRead: boolean, multiplier = 1): number {
  const base = weightUsedG * POINT_RULES.gramWeight + (volumeMl / 100) * POINT_RULES.per100Ml;
  const factor = barcodeRead ? POINT_RULES.barcodeFactor : POINT_RULES.noBarcodeFactor;
  const raw = roundPoints(base * factor * sanitizeMultiplier(multiplier));
  return Math.min(POINT_RULES.maxPoints, Math.max(POINT_RULES.minPoints, raw));
}

export function sanitizeMultiplier(m: number | undefined | null): number {
  if (typeof m !== 'number' || !Number.isFinite(m) || m <= 0) return 1;
  return Math.min(m, POINT_RULES.maxCampaignMultiplier);
}

function reject(code: string, input: DepositInput, extra?: Partial<DepositEvaluation>): DepositEvaluation {
  return {
    accepted: false,
    points: 0,
    rejection_code: code,
    rejection_reason: REJECTION_REASONS[code] ?? REJECTION_REASONS.DEVICE_REJECTED,
    weight_used_g: null,
    volume_ml: input.volume_ml,
    material: input.material,
    barcode_factor: 0,
    campaign_multiplier: sanitizeMultiplier(input.campaign_multiplier),
    flagged: false,
    flag_reason: null,
    ...extra,
  };
}

/** Penilaian lengkap satu botol. Server memanggil ini; hasilnya final. */
export function evaluateDeposit(input: DepositInput): DepositEvaluation {
  const product = input.barcode_read ? input.product ?? null : null;
  const material: Material = product?.material ?? input.material;
  const volume = product?.volume_ml ?? input.volume_ml;
  const w = input.weight_g;
  const mult = sanitizeMultiplier(input.campaign_multiplier);

  // 1. Keputusan mesin dihormati: yang ditolak mesin tidak pernah diberi poin.
  if (!input.device_accepted) {
    const code = input.device_rejection_code && REJECTION_REASONS[input.device_rejection_code]
      ? input.device_rejection_code : 'DEVICE_REJECTED';
    return reject(code, { ...input, material });
  }
  // 2. Pemeriksaan ulang server (mesin bisa salah/dimanipulasi).
  if (input.metal_detected) return reject('METAL', { ...input, material });
  if (!(POINT_RULES.acceptedMaterials as readonly string[]).includes(material)) {
    return reject('MATERIAL', { ...input, material });
  }
  if (w === null || !Number.isFinite(w) || w <= 0) return reject('WEIGHT_UNREADABLE', { ...input, material });
  if (w < POINT_RULES.minWeightG) return reject('UNDERWEIGHT', { ...input, material });
  if (volume === null || volume === undefined || !Number.isFinite(volume) || volume < 50 || volume > 5000) {
    return reject('SIZE_UNKNOWN', { ...input, material });
  }

  const classCap = weightClassCap(volume);
  const filledLimit = product
    ? product.empty_weight_g * POINT_RULES.filledFactorProduct
    : classCap * POINT_RULES.filledFactorClass;
  if (w > filledLimit) return reject('NOT_EMPTY', { ...input, material, volume_ml: volume });

  const cap = product ? product.empty_weight_g * POINT_RULES.emptyWeightTolerance : classCap;
  const weightUsed = Math.min(w, cap);

  let flag: string | null = null;
  if (input.barcode_read && !product) flag = 'Barcode terbaca tetapi produk belum terdaftar';
  else if (w > cap) flag = `Berat ${w} g melebihi batas ${round2(cap)} g (dibatasi)`;

  return {
    accepted: true,
    points: computePoints(weightUsed, volume, input.barcode_read, mult),
    rejection_code: null,
    rejection_reason: null,
    weight_used_g: round2(weightUsed),
    volume_ml: volume,
    material,
    barcode_factor: input.barcode_read ? POINT_RULES.barcodeFactor : POINT_RULES.noBarcodeFactor,
    campaign_multiplier: mult,
    flagged: flag !== null,
    flag_reason: flag,
  };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
