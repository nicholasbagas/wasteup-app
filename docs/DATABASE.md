# Database WasteUp (Supabase PostgreSQL)

Migrasi: `supabase/migrations/20261209000000_wasteup_core.sql`

## Tabel

| Tabel | Isi | Akses klien (RLS) |
|---|---|---|
| `profiles` | id, full_name, username, email, avatar_url, notify_push, created_at | baca/ubah milik sendiri (kolom aman saja); admin baca semua |
| `admin_users` | daftar administrator | baca diri sendiri; tidak bisa ditambah dari aplikasi |
| `machines` | machine_code (WST-XXX-0000), nama, lokasi, lat/lng, online_status, last_seen_at, fill_percentage, operational_status, firmware_version | semua pengguna masuk bisa baca; admin ubah nama/lokasi/status |
| `machine_secrets` | secret HMAC 32 byte per mesin | **tidak ada akses klien** (service role saja) |
| `qr_session_tokens` | jendela QR yang sudah dipakai | tidak ada akses klien |
| `sessions` | user_id, machine_id, origin (app/anonymous), device_session_id, session_status, started/activated/ended_at, total_bottles/rejected/weight/volume/points | milik sendiri |
| `deposits` | local_id, session_id, user_id, machine_id, barcode, product_id, material, volume_ml, weight_g, weight_used_g, barcode_read, barcode_factor, campaign_multiplier, metal_detected, accepted, rejection_code/reason, points, status (pending/success/rejected/awaiting_sync), flagged, flag_reason | milik sendiri; **tidak bisa diubah klien** |
| `point_ledger` | user_id, transaction_type (deposit/claim/admin_adjustment/redeem), reference_id, points_change, balance_after, note, created_by | milik sendiri; **append-only** (trigger menolak UPDATE/DELETE, bahkan dari server) |
| `wallets` | balance, total_earned, total_spent, total_bottles, total_weight_g | milik sendiri; hanya fungsi server yang menulis |
| `campaigns` | campaign_name, multiplier (≤ 5), start/end_date, active_status, machine_id (opsional) | semua baca; admin tulis (diaudit) |
| `products` | barcode, product_name, material, volume_ml, empty_weight_g, active_status | semua baca; admin tulis (diaudit) |
| `claims` | claim_token_hash (unik), machine_id, session_id, device_session_id, claimed_by, expires_at, claimed_at, status | milik sendiri |
| `admin_audit_log` | admin_id, action, target, points_change, reason, details, created_at | admin baca |
| view `machine_map` | mesin dengan koordinat + `is_online` (detak < 2 menit) | semua baca |

## Jaminan integritas poin

1. **Satu kredit per setoran**: indeks unik `point_ledger(reference_id)` untuk tipe deposit/claim.
2. **Idempoten**: `deposits UNIQUE(machine_id, local_id)`.
3. **Saldo = Σ ledger**: semua perubahan lewat `_ledger_apply()` yang mengunci baris dompet (`FOR UPDATE`) dan menulis `balance_after`. Diuji di `supabase/tests/api_flow.test.ts`.
4. **Saldo tidak negatif**: `CHECK (balance >= 0)`.
5. **Setoran berhasil tidak bisa diubah/dihapus**: trigger `deposits_protect`.
6. **Satu sesi hidup per pengguna & per mesin**: indeks unik parsial.
7. **Klien tidak bisa memanggil fungsi API**: `REVOKE EXECUTE` dari `anon`/`authenticated`; hanya `is_admin`, `admin_adjust_points`, `admin_overview` yang boleh dan ketiganya memeriksa `is_admin()` di server.

## Fungsi

| Fungsi | Dipanggil oleh |
|---|---|
| `api_create_app_session`, `api_app_end_session`, `api_claim_session` | Edge Function (setelah verifikasi JWT & tanda tangan QR) |
| `api_machine_auth`, `api_device_poll`, `api_deposit_context`, `api_record_deposit`, `api_device_end_session`, `api_device_heartbeat` | Edge Function (setelah verifikasi HMAC) |
| `api_is_admin`, `api_admin_create_machine`, `api_admin_rotate_secret` | Edge Function rute admin |
| `admin_adjust_points`, `admin_overview`, `is_admin` | Aplikasi (cek admin di server) |
| `expire_stale_sessions` | otomatis: sesi pending > 90 dtk → expired; aktif tanpa aktivitas > 5 menit → ended |

## Menjadikan akun administrator

Di SQL Editor Supabase:
```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'email-anda@contoh.com';
```
