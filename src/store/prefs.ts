import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface Prefs {
  onboardingDone: boolean;
  notifyDeposits: boolean;
  notifyCampaigns: boolean;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      onboardingDone: false,
      notifyDeposits: true,
      notifyCampaigns: true,
      set: (p) => set(p),
    }),
    { name: 'wasteup-prefs', storage: createJSONStorage(() => AsyncStorage) }
  )
);
