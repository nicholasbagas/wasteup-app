# WasteUp — Aplikasi Android Smart Recycling

> **Your Waste, Your Value.**
> BUKA APK → SCAN QR MESIN → MASUKKAN BOTOL → MESIN MEMERIKSA → BOTOL DITERIMA → POIN OTOMATIS MASUK KE WALLET

Aplikasi Android (React Native + Expo + TypeScript) dengan backend Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions) yang terhubung ke mesin **WasteUp Smart Lid v2** (ESP32).

## Status jujur (9 Des 2026)

| Bagian | Status |
|---|---|
| Rumus poin (TS bersama server + demo) | ✅ 17 unit test lolos (`npm test`), termasuk tabel contoh 21/28/14/65/0 |
| Database + RLS + ledger + fungsi SQL | ✅ migrasi lolos di PostgreSQL 16 lokal |
| Edge Function `api` (QR, sesi, setoran HMAC, klaim, admin) | ✅ 13 skenario integrasi lolos terhadap Postgres nyata (`npm run test:api`) |
| Simulator mesin (pengganti ESP32) | ✅ diuji ujung-ke-ujung: sesi app 28+14 poin, logam ditolak, klaim anonim 21 poin |
| Aplikasi (semua layar) | ✅ typecheck bersih, bundle Android (Hermes) berhasil dibuat, `expo prebuild` Android berhasil |
| Belum dijalankan di HP Android sungguhan | ⚠️ APK belum dibangun di sini (Android SDK tidak tersedia di lingkungan pembuat). Gunakan workflow GitHub Actions atau EAS di bawah |
| Belum di-deploy ke proyek Supabase asli | ⚠️ perlu proyek Supabase Anda |
| Mesin fisik / ESP32 | ❌ **belum diuji**. Firmware perlu diselaraskan dengan kontrak di `docs/API.md` |

## Struktur

```
src/app/            Layar (Expo Router): splash, onboarding, login/daftar/lupa, (tabs) home·wallet·scan·riwayat·profil,
                    scanner, session/[id], claim-result, transaction/[id], machines, machine/[id],
                    how-it-works, demo, admin/*, notifications, settings, help, profile-edit
src/components/     UI, ilustrasi mesin (SVG: depan/samping/belakang/potongan), animasi +POIN, QR lokal
src/store/          Zustand: auth, wallet (realtime), prefs, demo (terpisah dari produksi)
src/lib/            Klien Supabase, pemanggil API, format, tipe
supabase/migrations Skema SQL (tabel, RLS, ledger, fungsi API, audit)
supabase/functions/_shared   points.ts (rumus), qrformat.ts, crypto.ts — dipakai server & aplikasi
supabase/functions/api       Edge Function: /app/*, /device/*, /admin/*
supabase/tests      Uji integrasi API + server lokal tanpa Supabase
tools/device-sim.mjs  Simulator mesin dengan "LCD virtual" (QR berganti 30 dtk)
tests/              Unit test rumus poin & format QR
docs/               API.md, DATABASE.md, SETUP-DAN-BUILD.md, FIRMWARE.md
```

Mulai dari **docs/SETUP-DAN-BUILD.md**.

## Perintah

```bash
npm install            # .npmrc sudah memakai legacy-peer-deps
npm test               # unit test rumus poin
npm run typecheck
npm run test:api       # uji integrasi (butuh Deno + Postgres lokal, lihat docs)
npx expo start         # jalankan (butuh development build karena expo-camera dll.)
npm run device-sim     # simulator mesin
```

## Pratinjau UI di browser (web)

Untuk melihat tampilan aplikasi tanpa HP dan tanpa server: `npm run web:preview` menghasilkan `dist-web/wasteup-preview.html`
(satu file, bisa dibuka langsung di browser). Build ini memakai **data contoh di memori** (`src/lib/preview/`), ditandai pita
kuning "PRATINJAU UI" di setiap layar, kamera diganti tombol simulasi QR, dan peta memakai peta skematis.
Jangan pernah mengaktifkan `EXPO_PUBLIC_UI_PREVIEW=1` untuk build APK produksi.
