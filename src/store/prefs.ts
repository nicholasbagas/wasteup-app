import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface Prefs {
  onboardingDone: boolean;
  notifyDeposits: boolean;
  notifyCampaigns: boolean;
  /** Waktu terakhir pengguna membuka Notifikasi: penukaran yang selesai sesudahnya ditandai baru. */
  notifSeenAt: string | null;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      onboardingDone: false,
      notifyDeposits: true,
      notifyCampaigns: true,
      notifSeenAt: null,
      set: (p) => set(p),
    }),
    { name: 'wasteup-prefs', storage: createJSONStorage(() => AsyncStorage) }
  )
);
