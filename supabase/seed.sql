-- WasteUp — data awal OPSIONAL.
-- Sengaja tidak berisi mesin, produk, atau transaksi karangan.
--   * Mesin didaftarkan lewat aplikasi: Profil → Dashboard administrator → Mesin RVM
--     (atau POST /admin/machines), karena secret HMAC dibuat server dan hanya tampil sekali.
--   * Produk (barcode + berat kosong) diisi dari hasil menimbang botol asli.

-- Jadikan akun pertama Anda administrator (ganti email):
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'email-anda@contoh.com';

-- ---------------------------------------------------------------------------
-- Katalog penukaran poin AWAL (boleh diubah/dinonaktifkan admin di aplikasi: Admin → Hadiah).
-- Kurs awal: 1 poin = Rp1. TENTUKAN ULANG sebelum diluncurkan, sesuai anggaran & kerja sama mitra.
-- Penukaran diproses manual oleh tim WasteUp (kirim saldo / kode voucher), bukan otomatis.
-- ---------------------------------------------------------------------------
insert into public.rewards (category, provider, title, nominal_rp, cost_points, target_kind, brand_color, sort_order, description)
select * from (values
  ('ewallet','DANA','Saldo DANA Rp10.000',10000,10000,'phone','#118EEA',1,'Saldo dikirim ke akun DANA dengan nomor HP yang kamu masukkan.'),
  ('ewallet','DANA','Saldo DANA Rp25.000',25000,25000,'phone','#118EEA',1,'Saldo dikirim ke akun DANA dengan nomor HP yang kamu masukkan.'),
  ('ewallet','DANA','Saldo DANA Rp50.000',50000,50000,'phone','#118EEA',1,'Saldo dikirim ke akun DANA dengan nomor HP yang kamu masukkan.'),
  ('ewallet','GoPay','Saldo GoPay Rp10.000',10000,10000,'phone','#00AED6',2,'Saldo dikirim ke akun GoPay dengan nomor HP yang kamu masukkan.'),
  ('ewallet','GoPay','Saldo GoPay Rp25.000',25000,25000,'phone','#00AED6',2,'Saldo dikirim ke akun GoPay dengan nomor HP yang kamu masukkan.'),
  ('ewallet','GoPay','Saldo GoPay Rp50.000',50000,50000,'phone','#00AED6',2,'Saldo dikirim ke akun GoPay dengan nomor HP yang kamu masukkan.'),
  ('ewallet','OVO','Saldo OVO Rp10.000',10000,10000,'phone','#4C3494',3,'Saldo dikirim ke akun OVO dengan nomor HP yang kamu masukkan.'),
  ('ewallet','OVO','Saldo OVO Rp25.000',25000,25000,'phone','#4C3494',3,'Saldo dikirim ke akun OVO dengan nomor HP yang kamu masukkan.'),
  ('ewallet','ShopeePay','Saldo ShopeePay Rp10.000',10000,10000,'phone','#EE4D2D',4,'Saldo dikirim ke akun ShopeePay dengan nomor HP yang kamu masukkan.'),
  ('ewallet','ShopeePay','Saldo ShopeePay Rp25.000',25000,25000,'phone','#EE4D2D',4,'Saldo dikirim ke akun ShopeePay dengan nomor HP yang kamu masukkan.'),
  ('ewallet','LinkAja','Saldo LinkAja Rp10.000',10000,10000,'phone','#E82529',5,'Saldo dikirim ke akun LinkAja dengan nomor HP yang kamu masukkan.'),
  ('voucher','Shopee','Voucher Shopee Rp25.000',25000,25000,'email','#EE4D2D',1,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Shopee','Voucher Shopee Rp50.000',50000,50000,'email','#EE4D2D',1,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Tokopedia','Voucher Tokopedia Rp25.000',25000,25000,'email','#42B549',2,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Tokopedia','Voucher Tokopedia Rp50.000',50000,50000,'email','#42B549',2,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Lazada','Voucher Lazada Rp50.000',50000,50000,'email','#1A1AA6',3,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Lazada','Voucher Lazada Rp100.000',100000,100000,'email','#1A1AA6',3,'Kode voucher dikirim ke email kamu.'),
  ('voucher','Alfamart','Voucher Alfamart Rp25.000',25000,25000,'email','#D7141A',4,'Kode voucher belanja dikirim ke email kamu.'),
  ('voucher','Indomaret','Voucher Indomaret Rp25.000',25000,25000,'email','#0061AA',5,'Kode voucher belanja dikirim ke email kamu.')
) as v(category, provider, title, nominal_rp, cost_points, target_kind, brand_color, sort_order, description)
where not exists (select 1 from public.rewards);

-- Hadiah lain (migrasi 20261212000000). Donasi NONAKTIF sampai mitra penerima donasi ditetapkan
-- dan namanya ditulis di deskripsi; aktifkan lewat Admin > Katalog hadiah.
insert into public.rewards (category, provider, title, nominal_rp, cost_points, target_kind, brand_color, sort_order, description, active_status)
select * from (values
  ('other','Pulsa','Pulsa Rp10.000',10000,10000,'phone','#2F80ED',1,'Pulsa dikirim ke nomor HP yang kamu masukkan (semua operator).',true),
  ('other','Pulsa','Pulsa Rp25.000',25000,25000,'phone','#2F80ED',1,'Pulsa dikirim ke nomor HP yang kamu masukkan (semua operator).',true),
  ('other','Donasi Lingkungan','Donasi Lingkungan Rp10.000',10000,10000,'email','#2FB866',2,'Poinmu disalurkan sebagai donasi ke program lingkungan mitra WasteUp. Bukti donasi dikirim ke email kamu.',false),
  ('other','Donasi Lingkungan','Donasi Lingkungan Rp25.000',25000,25000,'email','#2FB866',2,'Poinmu disalurkan sebagai donasi ke program lingkungan mitra WasteUp. Bukti donasi dikirim ke email kamu.',false)
) as v(category, provider, title, nominal_rp, cost_points, target_kind, brand_color, sort_order, description, active_status)
where not exists (select 1 from public.rewards where category = 'other');
