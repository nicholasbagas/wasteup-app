-- WasteUp — data awal OPSIONAL.
-- Sengaja tidak berisi mesin, produk, atau transaksi karangan.
--   * Mesin didaftarkan lewat aplikasi: Profil → Dashboard administrator → Mesin RVM
--     (atau POST /admin/machines), karena secret HMAC dibuat server dan hanya tampil sekali.
--   * Produk (barcode + berat kosong) diisi dari hasil menimbang botol asli.

-- Jadikan akun pertama Anda administrator (ganti email):
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'email-anda@contoh.com';
