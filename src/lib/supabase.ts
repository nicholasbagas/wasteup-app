import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isConfigured } from './config';

// Bila belum dikonfigurasi, klien tetap dibuat dengan URL tiruan agar impor tidak gagal;
// layar-layar memeriksa `isConfigured` dan hanya Mode Demo yang tersedia.
export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://belum-dikonfigurasi.invalid',
  isConfigured ? SUPABASE_ANON_KEY : 'belum-dikonfigurasi',
  {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  }
);

// Hentikan/lanjutkan refresh token mengikuti status aplikasi (rekomendasi Supabase untuk React Native).
AppState.addEventListener('change', (state) => {
  if (!isConfigured) return;
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
