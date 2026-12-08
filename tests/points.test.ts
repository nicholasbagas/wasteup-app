/// <reference types="jest" />
/**
 * Unit test rumus poin WasteUp Smart Lid v2 — memakai tabel contoh dari spesifikasi.
 * Fungsi yang diuji adalah fungsi yang SAMA yang dipakai server (Edge Function) dan Mode Demo.
 */
import { computePoints, evaluateDeposit, POINT_RULES, weightClassCap, type DepositInput } from '../supabase/functions/_shared/points';
import { parseWasteUpQr } from '../supabase/functions/_shared/qrformat';

const base: DepositInput = { weight_g: 16.4, volume_ml: 600, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: true, product: null };

describe('tabel contoh spesifikasi', () => {
  test.each([
    ['Botol kecil 14 g 330 ml barcode', { weight_g: 14, volume_ml: 330, barcode_read: true }, 21],
    ['Botol sedang 16,4 g 600 ml barcode', { weight_g: 16.4, volume_ml: 600, barcode_read: true }, 28],
    ['Botol sedang tanpa barcode', { weight_g: 16.4, volume_ml: 600, barcode_read: false }, 14],
    ['Botol besar 35 g 1.500 ml barcode', { weight_g: 35, volume_ml: 1500, barcode_read: true }, 65],
  ])('%s → %i poin', (_name, o, expected) => {
    const r = evaluateDeposit({ ...base, ...o });
    expect(r.accepted).toBe(true);
    expect(r.points).toBe(expected);
  });

  test('Botol berisi → 0 poin (ditolak mesin)', () => {
    const r = evaluateDeposit({ ...base, weight_g: 612, device_accepted: false, device_rejection_code: 'NOT_EMPTY' });
    expect(r).toMatchObject({ accepted: false, points: 0, rejection_reason: 'Botol masih berisi' });
  });
  test('Botol berisi tetapi mesin bilang diterima → server tetap menolak', () => {
    const r = evaluateDeposit({ ...base, weight_g: 612 });
    expect(r).toMatchObject({ accepted: false, points: 0, rejection_code: 'NOT_EMPTY' });
  });
});

describe('aturan & batas', () => {
  test('faktor barcode 1 dan 0,5', () => {
    expect(evaluateDeposit(base).barcode_factor).toBe(1);
    expect(evaluateDeposit({ ...base, barcode_read: false }).barcode_factor).toBe(0.5);
  });
  test('maksimum 120 per botol', () => {
    expect(computePoints(35, 1500, true, 2)).toBe(120);
    expect(evaluateDeposit({ ...base, weight_g: 35, volume_ml: 1500, campaign_multiplier: 5 }).points).toBe(POINT_RULES.maxPoints);
  });
  test('minimum 1 poin untuk botol yang diterima', () => {
    expect(computePoints(0.1, 50, false, 0.1)).toBe(1);
  });
  test('pengali kampanye diterapkan dan disanitasi', () => {
    expect(evaluateDeposit({ ...base, campaign_multiplier: 2 }).points).toBe(57); // 28,4 × 2 = 56,8
    expect(evaluateDeposit({ ...base, campaign_multiplier: -3 }).points).toBe(28); // tidak sah → 1
    expect(evaluateDeposit({ ...base, campaign_multiplier: 99 }).campaign_multiplier).toBe(5);
  });
  test('berat dibatasi berat kosong produk × 1,2', () => {
    const product = { material: 'PET' as const, volume_ml: 600, empty_weight_g: 16.4 };
    const r = evaluateDeposit({ ...base, weight_g: 40, product });
    expect(r.weight_used_g).toBeCloseTo(19.68, 2);
    expect(r.points).toBe(32); // 19,68 + 12 = 31,68
    expect(r.flagged).toBe(true);
  });
  test('berat dibatasi batas kelas bila produk tidak dikenal', () => {
    expect(weightClassCap(600)).toBe(30);
    const r = evaluateDeposit({ ...base, weight_g: 45, barcode_read: false });
    expect(r.weight_used_g).toBe(30);
    expect(r.points).toBe(21); // (30 + 12) × 0,5
  });
  test('volume dari produk (barcode) mengalahkan estimasi mesin', () => {
    const product = { material: 'PET' as const, volume_ml: 1500, empty_weight_g: 35 };
    expect(evaluateDeposit({ ...base, weight_g: 35, volume_ml: 600, product }).points).toBe(65);
  });
  test('penolakan → 0 poin', () => {
    const cases: [Partial<DepositInput>, string][] = [
      [{ metal_detected: true }, 'METAL'],
      [{ material: 'OTHER' }, 'MATERIAL'],
      [{ weight_g: null }, 'WEIGHT_UNREADABLE'],
      [{ weight_g: 4.9 }, 'UNDERWEIGHT'],
      [{ volume_ml: null }, 'SIZE_UNKNOWN'],
      [{ device_accepted: false, device_rejection_code: 'METAL' }, 'METAL'],
      [{ device_accepted: false, device_rejection_code: 'KODE_ANEH' }, 'DEVICE_REJECTED'],
    ];
    for (const [o, code] of cases) {
      const r = evaluateDeposit({ ...base, ...o });
      expect(r.accepted).toBe(false);
      expect(r.points).toBe(0);
      expect(r.rejection_code).toBe(code);
    }
  });
  test('5 gram tepat masih diterima', () => {
    expect(evaluateDeposit({ ...base, weight_g: 5, volume_ml: 330 }).accepted).toBe(true);
  });
});

describe('format QR', () => {
  const sig = 'a'.repeat(32);
  test('QR sesi dan QR klaim dibedakan', () => {
    expect(parseWasteUpQr(`WU1.S.WST-SBY-0001.59000000.${sig}`)).toMatchObject({ kind: 'session', machineCode: 'WST-SBY-0001', window: 59000000 });
    expect(parseWasteUpQr(`WU1.C.WST-SBY-0001.ANON0001.1796000000.${sig}`)).toMatchObject({ kind: 'claim', deviceSessionId: 'ANON0001', expiresAt: 1796000000 });
  });
  test('QR asing ditolak tanpa request ke server', () => {
    for (const t of ['https://wasteup.id', 'WU1.S.WST-SBY-001.1.' + sig, `DEMO.S.WST-DMO-0001.5`, `WU1.S.WST-SBY-0001.1.${'z'.repeat(32)}`, '']) {
      expect(parseWasteUpQr(t)).toBeNull();
    }
  });
});
