# Setup, menjalankan, dan membangun APK WasteUp

## 0. Yang dibutuhkan
- Node.js 22, npm
- Akun Supabase (gratis cukup untuk prototipe) + Supabase CLI (`npx supabase`)
- Untuk APK: akun GitHub (cara A) **atau** akun Expo/EAS (cara B) **atau** Android Studio + JDK 17 (cara C)

## 1. Backend Supabase

```bash
npx supabase login
npx supabase link --project-ref <REF_PROYEK>
npx supabase db push                          # menerapkan supabase/migrations/*
npx supabase functions deploy api --no-verify-jwt
```
`--no-verify-jwt` diperlukan karena mesin memakai HMAC, bukan JWT; rute `/app/*` dan `/admin/*` memverifikasi JWT di dalam kode.

Lalu di Dashboard:
1. **Authentication → Providers → Email**: aktifkan, biarkan "Confirm email" menyala (verifikasi email).
2. **Authentication → URL Configuration**: tambahkan `wasteup://login` ke Redirect URLs.
3. Daftar akun lewat aplikasi, lalu jadikan admin (SQL di `docs/DATABASE.md`).
4. Di aplikasi: Profil → Dashboard administrator → **Mesin RVM** → daftarkan `WST-SBY-0001`. Salin secret 64-hex (hanya tampil sekali) ke firmware atau simulator.
5. (Opsional) **Produk barcode**: isi barcode + berat kosong hasil timbangan botol asli.

Realtime sudah diaktifkan oleh migrasi (publication `supabase_realtime`). Storage bucket `avatars` juga dibuat oleh migrasi.

## 2. Environment variables aplikasi

Salin `.env.example` → `.env`:
```
EXPO_PUBLIC_SUPABASE_URL=https://<REF>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable/anon key>
```
Hanya kunci publik (dibatasi RLS). **Jangan** menaruh service_role key, secret mesin, atau password database di aplikasi. Tanpa `.env`, aplikasi tetap berjalan dengan Mode Demo saja.

Edge Function memakai `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` yang otomatis tersedia di Supabase.

## 3. Menjalankan untuk pengembangan

Aplikasi memakai modul native (kamera, lokasi, WebView), jadi pakai **development build**, bukan Expo Go:
```bash
npm install
npx expo run:android      # perlu Android Studio, atau:
npx eas-cli build --profile development --platform android
npx expo start
```

## 4. Membangun APK untuk diuji

### Cara A — GitHub Actions (tanpa install apa pun di laptop)
1. Push folder ini ke repo GitHub (private).
2. Repo → Settings → Secrets and variables → Actions: tambahkan `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Actions → **Build APK** → Run workflow. Selesai ±15–25 menit.
4. Unduh artefak `wasteup-apk` → `app-release.apk` → pasang di HP (izinkan "instal dari sumber tidak dikenal").

Workflow juga menjalankan unit test dan typecheck sebelum membangun.

### Cara B — EAS Build (cloud Expo)
Isi env di `eas.json` profil `preview`, lalu:
```bash
npx eas-cli login
npx eas-cli build --profile preview --platform android
```
EAS memberi link unduhan APK.

### Cara C — lokal
```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# hasil: android/app/build/outputs/apk/release/app-release.apk
```

> APK ini ditandatangani dengan kunci debug (cukup untuk uji coba). Untuk Play Store, buat keystore sendiri dan pakai profil `production` (AAB).

## 5. Menguji tanpa mesin fisik

### Simulator mesin (backend asli)
```bash
export WU_API=https://<REF>.supabase.co/functions/v1/api
export WU_MACHINE_CODE=WST-SBY-0001
export WU_MACHINE_SECRET=<secret dari dashboard admin>
npm run device-sim
```
Buka `http://localhost:8787` di laptop → muncul "LCD virtual" dengan QR yang berganti tiap 30 detik. Pindai dengan aplikasi di HP, lalu tekan `1`–`6` di terminal untuk memasukkan botol. Poin muncul realtime di aplikasi.

### Mode Demo (tanpa server)
Login → Profil → Mode Demo, atau tombol di halaman login. Data hanya di HP, berlabel **DEMO — SIMULASI, BUKAN MESIN FISIK**.

## 6. Pengujian otomatis

```bash
npm test                 # 17 unit test rumus poin & format QR
npm run typecheck

# Uji integrasi API + SQL (butuh Deno dan PostgreSQL 16 lokal)
createdb wu
psql -d wu -f supabase/tests/00_local_stub.sql      # tiruan minimal auth/role Supabase
psql -d wu -f supabase/migrations/20261209000000_wasteup_core.sql
PGURL=postgres://postgres@localhost:5432/wu npm run test:api   # 13 skenario
```

## 7. Catatan
- Peta memakai OpenStreetMap + Leaflet di WebView (tanpa API key). Untuk lalu lintas tinggi, ganti ke penyedia tile berbayar sesuai kebijakan OSM.
- Push notification belum diaktifkan; notifikasi tampil di dalam aplikasi.
- Penukaran poin sengaja belum ada sampai aturan hadiah ditetapkan pengelola.
