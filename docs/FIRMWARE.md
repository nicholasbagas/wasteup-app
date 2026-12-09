# Menyelaraskan firmware Smart Lid v2 (ESP32) dengan server

Status: firmware v2 sudah diuji di host/simulasi, **belum** di ESP32 asli. Aplikasi & server ini mengikuti nama rute firmware; detail payload perlu dicocokkan. Daftar yang harus dicek di `v2_longform.ino`:

| # | Yang harus dipastikan di firmware | Nilai yang diharapkan server |
|---|---|---|
| 1 | Pin tidak berubah | LCD CS5 RST4 DC2 MOSI23 SCK18 · GM65 RX34 TX25 · ToF SDA21 SCL22 XSHUT32 · HX711 DT16 SCK17 · induktif 35 · servo 13 · ultrasonik TRIG14 ECHO33 · LED 26 · buzzer 19 · tombol 15 · GPIO27 cadangan (motor pemutar belum dipakai) |
| 2 | Isi QR sesi | `WU1.S.<kode>.<floor(unix/30)>.<hmac[0:32]>` dengan pesan `S|<kode>|<window>` |
| 3 | Jam | NTP sebelum menampilkan QR (QR & request ditolak bila jam meleset > 60–120 dtk) |
| 4 | Header request | `X-Machine-Code`, `X-Timestamp`, `X-Signature` |
| 5 | String kanonik HMAC | `METHOD\nPATH\nTIMESTAMP\nsha256hex(body)` dengan PATH tanpa `/functions/v1/api` |
| 6 | Body setoran | lihat `API.md` §3 (`local_id`, `session_id` / `device_session_id`, `barcode_read`, `material`, `volume_ml`, `weight_g`, `metal_detected`, `accepted`, `rejection_code`) |
| 7 | `local_id` | unik dan tetap sama saat dikirim ulang dari antrean flash |
| 8 | Poll sesi | `GET /device/session` tiap ±2 dtk saat siaga; `session:null` saat sesi berjalan = sesi diakhiri dari aplikasi |
| 9 | Akhir sesi | 60 dtk tanpa botol / tombol / 50 botol → `POST /device/session/end` |
| 10 | Sesi tanpa aplikasi | `device_session_id` 4–24 alfanumerik; setelah selesai tampilkan `WU1.C...` 2 menit |
| 11 | Kapasitas | `POST /device/heartbeat` dengan `fill_percentage` dari ultrasonik; firmware berhenti menerima di ≥ 95 % dan normal < 90 % |
| 12 | LCD poin | tampilkan `points` dari jawaban server, bukan hitungan lokal (hitungan lokal boleh sebagai estimasi saat offline, diberi tanda) |

Contoh HMAC di ESP32 (mbedtls):
```cpp
#include "mbedtls/md.h"
String hmacHex(const uint8_t* key, size_t keyLen, const String& msg) {
  uint8_t out[32];
  mbedtls_md_context_t ctx; mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, key, keyLen);
  mbedtls_md_hmac_update(&ctx, (const uint8_t*)msg.c_str(), msg.length());
  mbedtls_md_hmac_finish(&ctx, out); mbedtls_md_free(&ctx);
  char hex[65]; for (int i = 0; i < 32; i++) sprintf(hex + i * 2, "%02x", out[i]);
  return String(hex);
}
```
Acuan perilaku yang benar ada di `tools/device-sim.mjs` (sudah diuji terhadap server).

## Mode utama: QR struk (mesin tidak terhubung ke aplikasi)

Sejak 9 Des 2026 alur utama aplikasi adalah **QR struk**. Pengguna tidak memindai apa pun sebelum menyetor, dan mesin tidak perlu internet saat menerima botol. Pin tetap sama seperti baris 1 di atas.

1. Siaga: LCD "Tekan Mulai lalu masukkan botol".
2. Tombol (GPIO15) ditekan → mesin menerima botol seperti biasa (timbang, ToF, GM65, induktif, servo). Botol yang ditolak dikembalikan dan **tidak** masuk struk.
3. Tombol ditekan lagi, 60 dtk tanpa botol, atau sudah 20 botol diterima → buat struk dan tampilkan QR 2 menit, lalu kembali siaga. Botol ke-21 dst. masuk struk berikutnya.

Isi QR (teks, mode byte, ECC M):
```
WU1.R.<kode_mesin>.<receipt_id>.<items>.<sig>
receipt_id = 10 karakter acak [0-9a-z], dibuat per struk dengan esp_random()
             (ambil byte acak, buang nilai ≥ 252 supaya tidak bias, lalu % 36)
items      = botol diterima dipisah "_", maks 20, tiap botol <ml>-<dg>-<f>
             ml = volume ml basis 36 (50–5000), dg = berat ×10 dibulatkan, basis 36
             f  = A PET+barcode · B PET+ToF · C HDPE+barcode · D HDPE+ToF
sig        = 32 hex pertama HMAC-SHA256(secret_mesin, "R|<kode>|<receipt_id>|<items>")
```
Contoh: 600 ml 16,4 g barcode → `go-4k-A`; 330 ml 14 g tanpa barcode → `96-3w-B`.

- Poin **tidak** dimasukkan ke QR. Server menghitung ulang dari data botol (rumus `points.ts`). LCD boleh menampilkan perkiraan poin dengan tanda "±".
- Server menolak QR yang tanda tangannya salah, ID yang sudah pernah diklaim di mesin itu, dan lebih dari 30 struk per akun per jam.
- QR struk tidak punya masa berlaku karena mesin offline belum tentu punya jam yang benar. Karena itu QR hanya ditampilkan 2 menit dan sebaiknya segera dipindai pemiliknya.
- Untuk menguji tanpa ESP32: `node tools/device-sim.mjs struk 1 2 4` mencetak QR struk yang ditandatangani secret mesin.

Format QR sesi dan QR klaim di atas tetap didukung server untuk mesin yang online.
