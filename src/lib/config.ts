/** Konfigurasi dari environment (EXPO_PUBLIC_* dibaca saat build). Tanpa secret apa pun. */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const API_BASE = SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/api` : '';
/** Build "Pratinjau UI" (web demo UI/UX): memakai DATA CONTOH di memori, tanpa server. Jangan aktifkan di build produksi. */
export const UI_PREVIEW = process.env.EXPO_PUBLIC_UI_PREVIEW === '1';
export const isConfigured = UI_PREVIEW || (/^https:\/\/.+/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20);
