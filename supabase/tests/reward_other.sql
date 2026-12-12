-- Uji kategori "Hadiah lain" (migrasi 20261212000000): alur penukaran sama dengan e-wallet/voucher.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/reward_other.sql   (setelah stub, migrasi, seed)
\set QUIET on
insert into auth.users (id, email) values ('44444444-4444-4444-8444-444444444444', 'lainnya@uji.id'),
  ('55555555-5555-4555-8555-555555555555', 'admin2@uji.id') on conflict do nothing;
insert into public.admin_users (user_id) values ('55555555-5555-4555-8555-555555555555') on conflict do nothing;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
set role authenticated;
select public.admin_adjust_points('44444444-4444-4444-8444-444444444444', 30000, 'saldo awal uji hadiah lain');
reset role;

do $$
declare
  u uuid := '44444444-4444-4444-8444-444444444444';
  pulsa uuid; donasi uuid; r jsonb;
begin
  select id into pulsa from rewards where title = 'Pulsa Rp10.000';
  select id into donasi from rewards where title = 'Donasi Lingkungan Rp10.000';
  -- 0. Kategori lain di luar daftar tetap ditolak tabel
  begin
    insert into rewards (category, provider, title, nominal_rp, cost_points, target_kind) values ('barang','X','Barang X',1000,1000,'email');
    raise exception '0: kategori tak dikenal seharusnya ditolak';
  exception when check_violation then null;
  end;

  perform set_config('request.jwt.claim.sub', u::text, true);
  set local role authenticated;
  -- 1. Pulsa ke nomor HP: berhasil, poin terpotong 10.000
  r := redeem_reward(pulsa, '0812 3456 7890');
  assert (r->>'ok')::boolean and (r->>'balance_after')::int = 20000, '1: ' || r::text;
  -- 2. Donasi masih NONAKTIF di seed (mitra belum ditetapkan) → tidak bisa ditukar
  r := redeem_reward(donasi, 'lainnya@uji.id');
  assert r->>'code' = 'REWARD_UNAVAILABLE', '2: ' || r::text;
  -- 3. Pengguna biasa tidak bisa mengaktifkan hadiah sendiri
  --    (hadiah nonaktif juga tidak terlihat oleh pengguna biasa)
  assert not exists (select 1 from rewards where id = donasi), '3a: hadiah nonaktif terlihat';
  update rewards set active_status = true where id = donasi;
  reset role;
  assert (select active_status from rewards where id = donasi) = false, '3b: pengguna biasa bisa mengubah katalog';
  raise notice 'reward_other: semua skenario lulus';
end $$;
