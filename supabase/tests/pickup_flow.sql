-- Uji alur Waste Pickup di Postgres lokal (setelah 00_local_stub.sql dan semua migrasi).
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/pickup_flow.sql
\set QUIET on
insert into auth.users (id, email) values ('41111111-1111-4111-8111-111111111111', 'jemput@uji.id'),
  ('42222222-2222-4222-8222-222222222222', 'adminjemput@uji.id'), ('43333333-3333-4333-8333-333333333333', 'lainjemput@uji.id')
  on conflict do nothing;
insert into public.admin_users (user_id) values ('42222222-2222-4222-8222-222222222222') on conflict do nothing;

do $$
declare
  u uuid := '41111111-1111-4111-8111-111111111111';
  adm uuid := '42222222-2222-4222-8222-222222222222';
  other uuid := '43333333-3333-4333-8333-333333333333';
  r jsonb; p1 uuid; p2 uuid; p3 uuid; n int; bal_before int; bal_after int;
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  set local role authenticated;
  select coalesce((select balance from wallets where user_id = u), 0) into bal_before;

  -- 1. Validasi input
  -- 1a. Hanya botol plastik: tidak ada kolom/parameter kategori sama sekali
  assert not exists (select 1 from information_schema.columns where table_name = 'pickup_requests' and column_name like '%categor%'), '1a kolom kategori';
  assert (select pg_get_function_identity_arguments('public.create_pickup_request'::regproc)) not like '%categor%', '1a parameter kategori';
  -- 1b. Tanpa perkiraan berat dari pengguna: berat hanya dari timbangan petugas
  assert not exists (select 1 from information_schema.columns where table_name = 'pickup_requests' and column_name like 'est%'), '1b kolom perkiraan';
  assert (select pg_get_function_identity_arguments('public.create_pickup_request'::regproc)) not like '%weight%', '1b parameter berat';
  assert create_pickup_request('Jl. A', '081234567890', 'morning')->>'code' = 'INVALID_ADDRESS', '1c';
  assert create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '12345', 'morning')->>'code' = 'INVALID_PHONE', '1d';
  assert create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '081234567890', 'malam')->>'code' = 'INVALID_SLOT', '1e';

  -- 2. Berhasil: nomor +62 dinormalisasi, kode WP-YYYYMMDDnnnn, status waiting
  r := create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '+62 812-3456-7890', 'morning', 'pagar hijau');
  assert (r->>'ok')::boolean and r->>'status' = 'waiting', '2: ' || r::text;
  assert r->>'code' ~ '^WP-[0-9]{12}$', '2b kode ' || (r->>'code');
  p1 := (r->>'pickup_id')::uuid;
  assert (select phone || '|' || status || '|' || coalesce(verified_weight_kg::text, '-') from pickup_requests where id = p1) = '081234567890|waiting|-', '2c';

  -- 3. Maks 2 penjemputan aktif
  r := create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '081234567890', 'afternoon');
  p2 := (r->>'pickup_id')::uuid;
  assert (r->>'ok')::boolean, '3a';
  assert create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '081234567890', 'afternoon')->>'code' = 'TOO_MANY_ACTIVE', '3b';

  -- 4. Pengguna tidak bisa menulis tabel langsung atau memanggil fungsi admin
  begin
    update pickup_requests set status = 'ready' where id = p1;
    raise exception '4 seharusnya ditolak';
  exception when insufficient_privilege then null; end;
  begin
    insert into pickup_requests (code, user_id, address, phone, time_slot)
    values ('WP-X', u, 'Jl. Kebon Jeruk No. 42', '081234567890', 'morning');
    raise exception '4b seharusnya ditolak';
  exception when insufficient_privilege then null; end;
  begin
    perform admin_complete_pickup(p1, 8.4);
    raise exception '4c seharusnya ditolak';
  exception when insufficient_privilege then null; end;

  -- 5. Batalkan sendiri selama masih menunggu
  r := cancel_pickup_request(p2, 'salah pilih kategori');
  assert (r->>'ok')::boolean and (select status || '|' || cancelled_by from pickup_requests where id = p2) = 'cancelled|user', '5';
  assert cancel_pickup_request(p2)->>'code' = 'CANNOT_CANCEL', '5b';

  -- 6. Pengguna lain tidak melihat & tidak bisa membatalkan
  perform set_config('request.jwt.claim.sub', other::text, true);
  select count(*) into n from pickup_requests;
  assert n = 0, '6 RLS ' || n;
  assert cancel_pickup_request(p1)->>'code' = 'NOT_FOUND', '6b';

  -- 7. Admin: verifikasi sebelum ditugaskan ditolak; tugaskan; pengguna tak bisa batal lagi
  perform set_config('request.jwt.claim.sub', adm::text, true);
  assert admin_complete_pickup(p1, 8.4)->>'code' = 'NOT_ASSIGNED', '7a';
  assert admin_assign_pickup(p1, 'Al')->>'code' = 'OFFICER_REQUIRED', '7b';
  r := admin_assign_pickup(p1, 'Andi Saputra');
  assert (r->>'ok')::boolean, '7c ' || r::text;
  perform set_config('request.jwt.claim.sub', u::text, true);
  assert cancel_pickup_request(p1)->>'code' = 'CANNOT_CANCEL', '7d';
  assert (select status || '|' || officer_name from pickup_requests where id = p1) = 'assigned|Andi Saputra', '7e';

  -- 8. Verifikasi lapangan → READY dengan berat terverifikasi; poin TIDAK bertambah
  perform set_config('request.jwt.claim.sub', adm::text, true);
  assert admin_complete_pickup(p1, 0)->>'code' = 'INVALID_WEIGHT', '8a';
  r := admin_complete_pickup(p1, 8.4, 'botol bersih, sudah dipilah');
  assert (r->>'ok')::boolean and r->>'status' = 'ready', '8b ' || r::text;
  assert admin_complete_pickup(p1, 9)->>'code' = 'NOT_ASSIGNED', '8c sekali saja';
  assert admin_cancel_pickup(p1, 'coba batalkan yang sudah selesai')->>'code' = 'ALREADY_PROCESSED', '8d';
  perform set_config('request.jwt.claim.sub', u::text, true);
  assert (select status || '|' || verified_weight_kg || '|' || (picked_up_at is not null) from pickup_requests where id = p1) = 'ready|8.40|true', '8e';
  select coalesce((select balance from wallets where user_id = u), 0) into bal_after;
  assert bal_after = bal_before, '8f READY tidak boleh menambah poin';

  -- 9. Admin membatalkan wajib dengan alasan
  r := create_pickup_request('Jl. Kebon Jeruk No. 42, Jakarta Barat', '081234567890', 'afternoon');
  p3 := (r->>'pickup_id')::uuid;
  perform set_config('request.jwt.claim.sub', adm::text, true);
  assert admin_cancel_pickup(p3, 'singkat')->>'code' = 'REASON_REQUIRED', '9a';
  assert (admin_cancel_pickup(p3, 'alamat di luar area layanan')->>'ok')::boolean, '9b';
  assert (select count(*) from admin_audit_log where target_table = 'pickup_requests' and target_user = u and created_at >= now()) = 3, '9c audit (baris dari uji ini saja)';
  raise notice 'pickup_flow: 9 skenario lulus';
end $$;
