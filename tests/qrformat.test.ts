/// <reference types="jest" />
/** Unit test format QR struk (WU1.R…) — parser yang sama dipakai server dan aplikasi. */
import { decodeReceiptItems, encodeReceiptItems, parseWasteUpQr, RECEIPT_MAX_ITEMS, type ReceiptItem } from '../supabase/functions/_shared/qrformat';

const SIG = 'ab'.repeat(16);
const items: ReceiptItem[] = [
  { volume_ml: 600, weight_g: 16.4, material: 'PET', barcode_read: true },
  { volume_ml: 330, weight_g: 14, material: 'PET', barcode_read: false },
  { volume_ml: 1000, weight_g: 38.5, material: 'HDPE', barcode_read: true },
];

describe('QR struk', () => {
  test('encode → decode bolak-balik', () => {
    const raw = encodeReceiptItems(items);
    expect(raw).toBe('go-4k-A_96-3w-B_rs-ap-C');
    expect(decodeReceiptItems(raw)).toEqual(items);
  });
  test('parse QR struk lengkap', () => {
    const qr = parseWasteUpQr(`WU1.R.WST-SBY-0001.k3x9q2m7za.${encodeReceiptItems(items)}.${SIG}`);
    expect(qr?.kind).toBe('receipt');
    if (qr?.kind !== 'receipt') return;
    expect(qr.machineCode).toBe('WST-SBY-0001');
    expect(qr.receiptId).toBe('k3x9q2m7za');
    expect(qr.items).toHaveLength(3);
  });
  test('menolak isi yang tidak wajar atau format rusak', () => {
    expect(parseWasteUpQr(`WU1.R.WST-SBY-0001.k3x9q2m7za.1-4k-A.${SIG}`)).toBeNull(); // 1 ml
    expect(parseWasteUpQr(`WU1.R.WST-SBY-0001.K3X9Q2M7ZA.go-4k-A.${SIG}`)).toBeNull(); // ID huruf besar
    expect(parseWasteUpQr(`WU1.R.WST-SBY-0001.k3x9q2m7.go-4k-A.${SIG}`)).toBeNull(); // ID terlalu pendek
    expect(parseWasteUpQr(`WU1.R.WST-SBY-0001.k3x9q2m7za.go-4k-E.${SIG}`)).toBeNull(); // bendera asing
    const many = Array(RECEIPT_MAX_ITEMS + 1).fill(items[0]);
    expect(parseWasteUpQr(`WU1.R.WST-SBY-0001.k3x9q2m7za.${encodeReceiptItems(many)}.${SIG}`)).toBeNull();
  });
  test('20 botol masih muat dalam batas panjang QR', () => {
    const qr = `WU1.R.WST-SBY-0001.k3x9q2m7za.${encodeReceiptItems(Array(RECEIPT_MAX_ITEMS).fill(items[2]))}.${SIG}`;
    expect(qr.length).toBeLessThanOrEqual(320);
    expect(parseWasteUpQr(qr)?.kind).toBe('receipt');
  });
});
