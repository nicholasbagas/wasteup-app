/**
 * MODE DEMO — simulasi lokal, BUKAN mesin fisik.
 * - Seluruh data disimpan di perangkat (AsyncStorage, kunci terpisah), tidak pernah dikirim ke server.
 * - Saldo demo terpisah total dari saldo produksi.
 * - Memakai fungsi evaluateDeposit yang SAMA dengan server (supabase/functions/_shared/points.ts).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { evaluateDeposit, type DepositEvaluation, type DepositInput, type ProductInfo } from '@shared/points';

export const DEMO_MACHINE = { code: 'WST-DMO-0001', name: 'Mesin Demo WasteUp (virtual)', location: 'Simulasi di aplikasi' };

export interface DemoScenario {
  key: string;
  title: string;
  subtitle: string;
  input: Omit<DepositInput, 'campaign_multiplier'>;
  binFull?: boolean;
}

// Produk contoh HANYA untuk simulasi; berat kosong mengikuti tabel contoh WasteUp v2.
const P600: ProductInfo = { material: 'PET', volume_ml: 600, empty_weight_g: 16.4, product_name: 'Botol contoh 600 ml' };
const P330: ProductInfo = { material: 'PET', volume_ml: 330, empty_weight_g: 14, product_name: 'Botol contoh 330 ml' };
const P1500: ProductInfo = { material: 'PET', volume_ml: 1500, empty_weight_g: 35, product_name: 'Botol contoh 1,5 L' };

export const DEMO_SCENARIOS: DemoScenario[] = [
  { key: 'b600', title: 'Botol 600 ml, dikenali kamera', subtitle: '16,4 g · PET', input: { weight_g: 16.4, volume_ml: 600, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: true, product: P600 } },
  { key: 'b330', title: 'Botol 330 ml, dikenali kamera', subtitle: '14 g · PET', input: { weight_g: 14, volume_ml: 330, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: true, product: P330 } },
  { key: 'b1500', title: 'Botol 1.500 ml, dikenali kamera', subtitle: '35 g · PET', input: { weight_g: 35, volume_ml: 1500, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: true, product: P1500 } },
  { key: 'nobc', title: 'Botol tak dikenali kamera', subtitle: '600 ml dari ukuran · faktor 0,5', input: { weight_g: 16.4, volume_ml: 600, barcode_read: false, material: 'PET', metal_detected: false, device_accepted: true, product: null } },
  { key: 'filled', title: 'Botol masih berisi', subtitle: 'berat 612 g', input: { weight_g: 612, volume_ml: 600, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: false, device_rejection_code: 'NOT_EMPTY', product: P600 } },
  { key: 'metal', title: 'Kaleng / logam', subtitle: 'bukan botol plastik', input: { weight_g: 15, volume_ml: 330, barcode_read: true, material: 'OTHER', metal_detected: true, device_accepted: false, device_rejection_code: 'METAL', product: null } },
  { key: 'full', title: 'Tong penuh', subtitle: 'kapasitas ≥ 95 %', binFull: true, input: { weight_g: 16.4, volume_ml: 600, barcode_read: true, material: 'PET', metal_detected: false, device_accepted: false, device_rejection_code: 'BIN_FULL', product: P600 } },
];

export interface DemoDeposit extends DepositEvaluation {
  id: string;
  title: string;
  weight_g: number | null;
  created_at: string;
}

interface DemoState {
  balance: number;
  totalBottles: number;
  totalWeight: number;
  history: DemoDeposit[];
  session: null | { startedAt: string; deposits: DemoDeposit[]; endedAt: string | null; binFull: boolean };
  multiplier: number;
  startSession: () => void;
  insertBottle: (s: DemoScenario) => DemoDeposit | null;
  endSession: () => void;
  setMultiplier: (m: number) => void;
  reset: () => void;
}

export const useDemo = create<DemoState>()(
  persist(
    (set, get) => ({
      balance: 0,
      totalBottles: 0,
      totalWeight: 0,
      history: [],
      session: null,
      multiplier: 1,
      startSession: () => set({ session: { startedAt: new Date().toISOString(), deposits: [], endedAt: null, binFull: false } }),
      insertBottle: (s) => {
        const sess = get().session;
        if (!sess || sess.endedAt) return null;
        const accepted = sess.deposits.filter((d) => d.accepted).length;
        let ev = evaluateDeposit({ ...s.input, campaign_multiplier: get().multiplier });
        if (accepted >= 50 && ev.accepted) {
          ev = { ...ev, accepted: false, points: 0, rejection_code: 'SESSION_LIMIT', rejection_reason: 'Batas 50 botol per sesi tercapai' };
        }
        const dep: DemoDeposit = { ...ev, id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: s.title, weight_g: s.input.weight_g, created_at: new Date().toISOString() };
        set({
          session: { ...sess, deposits: [dep, ...sess.deposits], binFull: sess.binFull || !!s.binFull },
          balance: get().balance + dep.points,
          totalBottles: get().totalBottles + (dep.accepted ? 1 : 0),
          totalWeight: get().totalWeight + (dep.accepted ? dep.weight_g ?? 0 : 0),
          history: [dep, ...get().history].slice(0, 200),
        });
        return dep;
      },
      endSession: () => {
        const sess = get().session;
        if (sess && !sess.endedAt) set({ session: { ...sess, endedAt: new Date().toISOString() } });
      },
      setMultiplier: (m) => set({ multiplier: m }),
      reset: () => set({ balance: 0, totalBottles: 0, totalWeight: 0, history: [], session: null, multiplier: 1 }),
    }),
    { name: 'wasteup-demo-only', storage: createJSONStorage(() => AsyncStorage) }
  )
);
