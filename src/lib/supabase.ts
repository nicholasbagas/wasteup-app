import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL, UI_PREVIEW, isConfigured } from './config';
import { previewClient } from './preview/client';

// Bila belum dikonfigurasi, klien tetap dibuat dengan URL tiruan agar impor tidak gagal;
// layar-layar memeriksa `isConfigured` dan hanya Mode Demo yang tersedia.
const realClient = () => createClient(
  isConfigured ? SUPABASE_URL : 'https://belum-dikonfigurasi.invalid',
  isConfigured ? SUPABASE_ANON_KEY : 'belum-dikonfigurasi',
  {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  }
);
/** Build pratinjau UI memakai klien data contoh (src/lib/preview); build biasa memakai Supabase sungguhan. */
export const supabase: ReturnType<typeof realClient> = UI_PREVIEW ? previewClient : realClient();

// Hentikan/lanjutkan refresh token mengikuti status aplikasi (rekomendasi Supabase untuk React Native).
AppState.addEventListener('change', (state) => {
  if (!isConfigured || UI_PREVIEW) return;
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
