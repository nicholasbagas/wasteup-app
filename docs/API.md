# Kontrak API WasteUp v1 (aplikasi ↔ server ↔ mesin)

Basis URL: `https://<project-ref>.supabase.co/functions/v1/api`

Nama rute mengikuti rancangan firmware Smart Lid v2 (`POST /app/sessions`, `GET /device/session`, `POST /device/deposits`, `POST /app/claims`). **Bentuk payload di bawah adalah usulan v1** yang sudah diimplementasikan dan diuji di server; firmware v2 perlu diselaraskan dengannya (lihat `FIRMWARE.md`).

Semua jawaban JSON. Gagal: `{ "ok": false, "code": "KODE", "message": "teks Indonesia" }`.

---

## 1. Format QR

### QR SESI (layar LCD mesin, berganti tiap 30 detik)
```
WU1.S.<machine_code>.<window>.<sig>
window = floor(unix_detik / 30)
sig    = 32 karakter hex pertama dari HMAC-SHA256(secret_mesin, "S|<machine_code>|<window>")
contoh : WU1.S.WST-SBY-0001.59892329.c71ebf90be36cd5b823cbfdae057f4f1
```
- Tidak memuat data pengguna. Dibuat mesin secara lokal (tidak perlu internet untuk berganti).
- Server menerima `window` saat ini atau satu sebelumnya (≤ ±60 dtk), menolak yang lebih tua (`QR_EXPIRED`).
- Setiap `(mesin, window)` hanya bisa dipakai **sekali** (`QR_USED`).

### QR KLAIM (setelah sesi tanpa aplikasi, berlaku 2 menit, sekali klaim)
```
WU1.C.<machine_code>.<device_session_id>.<expires_unix>.<sig>
sig = 32 hex pertama dari HMAC-SHA256(secret_mesin, "C|<machine_code>|<device_session_id>|<expires_unix>")
device_session_id: 4–24 huruf/angka, dibuat mesin
```
- Server menyimpan SHA-256 dari teks QR → klaim kedua ditolak (`ALREADY_CLAIMED`).
- Poin dihitung dari setoran yang tercatat di server untuk sesi tersebut, **bukan** dari isi QR.
- Bila mesin sempat offline, klaim tetap tertaut; setoran yang menyusul otomatis masuk ke pengklaim.

Awalan `S` dan `C` berbeda sehingga kedua QR tidak tercampur fungsinya. Aplikasi menolak QR lain tanpa menghubungi server.

---

## 2. Autentikasi mesin (HMAC-SHA256)

Header setiap request `/device/*`:
```
X-Machine-Code: WST-SBY-0001
X-Timestamp:    1796770004            (unix detik; selisih maks 120 dtk dari server → sinkronkan NTP)
X-Signature:    hex(HMAC-SHA256(secret_32_byte, kanonik))
kanonik = METHOD + "\n" + PATH + "\n" + X-Timestamp + "\n" + hex(SHA256(body_mentah))
PATH    = "/device/deposits" (tanpa /functions/v1/api)
GET     → body kosong "" → SHA256 = e3b0c442...b855
```
Secret 32 byte (64 hex) dibuat server saat admin mendaftarkan mesin dan **hanya ditampilkan sekali**.

---

## 3. Rute mesin

### `GET /device/session`
Dipanggil tiap ±2 dtk saat siaga. Juga menandai mesin online.
```json
{ "session": { "id": "uuid", "user_display_name": "Nicholas", "status": "active",
               "started_at": "...", "bottles": 0, "points": 0, "max_bottles": 50, "idle_timeout_s": 60 },
  "campaign_multiplier": 1 }
```
`session: null` = tidak ada sesi / sesi diakhiri dari aplikasi → kembali siaga.

### `POST /device/deposits`
Satu request per botol setelah diperiksa. **Idempoten per `local_id`**: kirim ulang (koneksi putus / antrean flash) tidak menggandakan poin.
```json
{
  "local_id": "A1B2C3D4-0007",          // unik per mesin, 4–40 [A-Za-z0-9_-]
  "session_id": "uuid",                 // sesi dari GET /device/session, ATAU
  "device_session_id": "Ab12cd34",      // sesi tanpa aplikasi (anonim)
  "barcode": "8991234567890",           // null bila tak terbaca
  "barcode_read": true,
  "material": "PET",                    // PET | HDPE | OTHER | UNKNOWN
  "volume_ml": 600,                     // dari tabel produk / estimasi diameter ToF
  "weight_g": 16.4,                     // null bila tak terbaca
  "diameter_mm": 65,
  "metal_detected": false,
  "accepted": true,                     // keputusan mesin (talang dimiringkan?)
  "rejection_code": null,               // METAL | MATERIAL | SIZE_UNKNOWN | NOT_EMPTY | WEIGHT_UNREADABLE | UNDERWEIGHT | BIN_FULL | TIMEOUT
  "measured_at": "2026-12-09T05:44:35Z"
}
```
Jawaban (LCD menampilkan poin dari server, bukan hitungan sendiri):
```json
{ "ok": true, "duplicate": false, "credited": true, "deposit_id": "uuid", "local_id": "...",
  "accepted": true, "points": 28, "status": "success", "rejection_reason": null }
```
Server **menghitung ulang** dan bisa menolak walau mesin menerima (mis. berat jelas berisi air). Mesin tidak pernah bisa menaikkan poin: yang ditolak mesin selalu 0. HTTP 5xx / jaringan putus → simpan di antrean, kirim ulang nanti dengan `local_id` yang sama.

### `POST /device/session/end`
`{ "session_id": "uuid" }` atau `{ "device_session_id": "Ab12cd34", "reason": "idle_60s" }`

### `POST /device/heartbeat`
`{ "fill_percentage": 42.5, "firmware_version": "2.0.1" }` → `operational_status` menjadi `full` saat ≥ 95 %, kembali `active` saat < 90 %.

---

## 4. Rute aplikasi (`Authorization: Bearer <JWT Supabase>`)

| Rute | Body | Hasil sukses |
|---|---|---|
| `POST /app/sessions` | `{ "qr": "WU1.S...." }` | `{ ok, session_id, resumed, machine{id,code,name,location}, user_name }` |
| `POST /app/sessions/end` | `{ "session_id" }` | `{ ok, session }` |
| `POST /app/claims` | `{ "qr": "WU1.C...." }` | `{ ok, points, bottles, awaiting_sync, machine }` |
| `POST /app/receipts` | `{ "qr": "WU1.R...." }` (QR struk, lihat `FIRMWARE.md`) | `{ ok, receipt_id, points, bottles, rejected, items[], machine }` · gagal: `INVALID_QR`, `RECEIPT_USED` (409), `TOO_MANY_RECEIPTS` (429), `UNKNOWN_MACHINE` |

Kode gagal: `INVALID_QR`, `WRONG_QR_TYPE`, `QR_EXPIRED`, `QR_USED`, `UNKNOWN_MACHINE`, `MACHINE_OFFLINE`, `MACHINE_FULL`, `MACHINE_BUSY`, `MACHINE_UNAVAILABLE`, `ACTIVE_SESSION_ELSEWHERE`, `CLAIM_EXPIRED`, `ALREADY_CLAIMED`.

Data lain (saldo, ledger, riwayat, peta) dibaca aplikasi langsung dari tabel lewat Supabase dengan RLS; pembaruan datang lewat **Supabase Realtime** (`wallets`, `deposits`, `sessions`, `point_ledger`, `machines`).

## 5. Rute admin (JWT + terdaftar di `admin_users`)

| Rute | Body |
|---|---|
| `POST /admin/machines` | `{ machine_code, machine_name, location, latitude, longitude }` → `secret_hex` (sekali) |
| `POST /admin/machines/rotate-secret` | `{ machine_id }` → `secret_hex` baru |

Penyesuaian poin manual: RPC `admin_adjust_points(p_user, p_delta, p_reason)` — alasan wajib ≥ 10 karakter, tercatat di `admin_audit_log` bersama ID admin dan waktu.

## 6. Rumus poin (server, `supabase/functions/_shared/points.ts`)

```
poin = (berat_dipakai × 1 + volume_ml / 100 × 2) × faktor_barcode × pengali_kampanye
faktor_barcode = 1 (terbaca) | 0,5 (tidak terbaca, ukuran dari ToF)
berat_dipakai  = min(berat, berat_kosong_produk × 1,2)   bila barcode dikenali di tabel products
               = min(berat, batas_kelas_volume)           bila tidak (≤400ml 20 g · ≤700 30 g · ≤1100 40 g · ≤1600 50 g · lainnya 90 g)
dibulatkan, batas 1–120; ditolak = 0
pengali kampanye: tertinggi dari kampanye aktif, maks 5
```
Penolakan server: logam, bahan bukan PET/HDPE, berat tak terbaca, < 5 g, volume tak dikenal, berat > berat kosong × 3 (atau > batas kelas × 2,5) = masih berisi, lebih dari 50 botol per sesi.

> Batas kelas berat di atas adalah **asumsi awal** dan perlu dikalibrasi dengan botol merek lokal yang ditimbang.
