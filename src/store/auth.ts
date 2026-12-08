import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { isConfigured } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  init: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

let initialized = false;

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  profile: null,
  isAdmin: false,
  init: async () => {
    if (initialized) return;
    initialized = true;
    if (!isConfigured) {
      set({ ready: true });
      return;
    }
    const { data } = await supabase.auth.getSession();
    set({ session: data.session });
    if (data.session) await get().refreshProfile();
    set({ ready: true });
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session });
      if (session) get().refreshProfile();
      else set({ profile: null, isAdmin: false });
    });
  },
  refreshProfile: async () => {
    const uid = get().session?.user.id;
    if (!uid) return;
    const [{ data: profile }, { data: admin }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      // Status admin dibaca dari server (RLS + fungsi SECURITY DEFINER), bukan dari klien.
      supabase.rpc('is_admin'),
    ]);
    set({ profile: (profile as Profile) ?? null, isAdmin: admin === true });
  },
  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, profile: null, isAdmin: false });
  },
}));

export function displayName(p: Profile | null | undefined): string {
  if (!p) return 'Teman WasteUp';
  return p.full_name?.trim() || p.username || 'Teman WasteUp';
}
export function firstName(p: Profile | null | undefined): string {
  return displayName(p).split(' ')[0];
}
