import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import type { Wallet } from '@/lib/types';

export type SyncState = 'connecting' | 'live' | 'offline';

interface WalletState {
  wallet: Wallet | null;
  sync: SyncState;
  /** Dinaikkan setiap ada perubahan dari server agar layar lain memuat ulang. */
  version: number;
  load: () => Promise<void>;
  subscribe: (userId: string) => () => void;
}

let channel: RealtimeChannel | null = null;

export const useWallet = create<WalletState>((set, get) => ({
  wallet: null,
  sync: 'connecting',
  version: 0,
  load: async () => {
    const { data, error } = await supabase.from('wallets').select('*').maybeSingle();
    if (!error) set({ wallet: (data as Wallet) ?? null });
  },
  subscribe: (userId: string) => {
    if (channel) supabase.removeChannel(channel);
    set({ sync: 'connecting' });
    channel = supabase
      .channel(`wallet-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${userId}` }, (payload) => {
        // Saldo selalu diambil dari baris server, tidak pernah dihitung di klien.
        if (payload.new && (payload.new as Wallet).user_id) set({ wallet: payload.new as Wallet, version: get().version + 1 });
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          set({ sync: 'live' });
          get().load(); // tutup celah data saat koneksi sempat putus
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          set({ sync: 'offline' });
        }
      });
    return () => {
      if (channel) supabase.removeChannel(channel);
      channel = null;
    };
  },
}));
