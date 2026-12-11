-- Uji papan peringkat, rekap dampak, dan laporan admin (migrasi 20261211000000_feedback.sql).
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/feedback_flow.sql
-- Semua data uji dibuat di dalam satu transaksi lalu dibatalkan (ROLLBACK), jadi tidak ada yang tertinggal.
\set QUIET on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('51111111-1111-4111-8111-111111111111', 'alya@peringkat.uji', '{"full_name":"Alya Putri"}'),
  ('52222222-2222-4222-8222-222222222222', 'bima@peringkat.uji', '{"full_name":"Bima Santoso"}'),
  ('53333333-3333-4333-8333-333333333333', 'citra@peringkat.uji', '{"username":"citra_x"}'),
  ('54444444-4444-4444-8444-444444444444', 'admin@peringkat.uji', '{"full_name":"Dewi"}');
insert into public.admin_users (user_id) values ('54444444-4444-4444-8444-444444444444');

-- Hanya pengguna uji yang tampil, supaya data lama di database lokal tidak mengganggu peringkat.
update profiles set show_on_leaderboard = false where id not in (
  '51111111-1111-4111-8111-111111111111', '52222222-2222-4222-8222-222222222222', '53333333-3333-4333-8333-333333333333',
  '54444444-4444-4444-8444-444444444444');

create temp table base as
  select (select count(*) from deposits where accepted and status = 'success' and created_at >= _month_start_wib()) as month_bottles;
grant select on base to authenticated;

insert into machines (id, machine_code, machine_name) values ('5aaaaaaa-0000-4000-8000-000000000001', 'WST-TST-0901', 'Mesin uji peringkat');
insert into sessions (id, user_id, machine_id, origin, session_status) values
  ('5b000000-0000-4000-8000-00000000000a', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended'),
  ('5b000000-0000-4000-8000-00000000000b', '52222222-2222-4222-8222-222222222222', '5aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended'),
  ('5b000000-0000-4000-8000-00000000000c', '53333333-3333-4333-8333-333333333333', '5aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended'),
  ('5b000000-0000-4000-8000-0000000000a1', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended'),
  ('5b000000-0000-4000-8000-0000000000a2', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended');

-- Bulan ini: Alya 3 diterima (20 g) + 1 ditolak, Bima 5 (15 g), Citra 4 (15 g, disembunyikan nanti).
insert into deposits (local_id, session_id, user_id, machine_id, weight_g, weight_used_g, accepted, points, status, created_at)
select 'ALYA' || g, '5b000000-0000-4000-8000-00000000000a', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001',
       20, 20, true, 30, 'success', now() - interval '1 minute' from generate_series(1, 3) g;
insert into deposits (local_id, session_id, user_id, machine_id, weight_g, accepted, points, status, rejection_code)
values ('ALYAX', '5b000000-0000-4000-8000-00000000000a', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001',
        15, false, 0, 'rejected', 'METAL');
insert into deposits (local_id, session_id, user_id, machine_id, weight_g, weight_used_g, accepted, points, status, created_at)
select 'BIMA' || g, '5b000000-0000-4000-8000-00000000000b', '52222222-2222-4222-8222-222222222222', '5aaaaaaa-0000-4000-8000-000000000001',
       15, 15, true, 25, 'success', now() - interval '1 minute' from generate_series(1, 5) g;
insert into deposits (local_id, session_id, user_id, machine_id, weight_g, weight_used_g, accepted, points, status, created_at)
select 'CITRA' || g, '5b000000-0000-4000-8000-00000000000c', '53333333-3333-4333-8333-333333333333', '5aaaaaaa-0000-4000-8000-000000000001',
       15, 15, true, 25, 'success', now() - interval '1 minute' from generate_series(1, 4) g;
-- Maret 2026 (WIB): Alya menyetor di dua minggu berbeda, dengan penukaran poin di antaranya.
insert into deposits (local_id, session_id, user_id, machine_id, weight_g, weight_used_g, accepted, points, status, created_at) values
  ('ALYAM1', '5b000000-0000-4000-8000-0000000000a1', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001', 20, 20, true, 30, 'success', '2026-03-02 10:00+07'),
  ('ALYAM2', '5b000000-0000-4000-8000-0000000000a2', '51111111-1111-4111-8111-111111111111', '5aaaaaaa-0000-4000-8000-000000000001', 20, 20, true, 30, 'success', '2026-03-16 10:00+07');
insert into rewards (id, category, provider, title, nominal_rp, cost_points, target_kind)
  values ('5c000000-0000-4000-8000-000000000001', 'ewallet', 'DANA', 'Saldo DANA uji', 10000, 10000, 'phone');
insert into redemptions (user_id, reward_id, reward_snapshot, points, target, status, created_at)
  values ('51111111-1111-4111-8111-111111111111', '5c000000-0000-4000-8000-000000000001', '{}', 10000, '081234567890', 'completed', '2026-03-05 10:00+07');
-- Penjemputan Alya yang sudah diverifikasi bulan ini (8,4 kg), dan satu yang masih menunggu (tidak dihitung).
insert into pickup_requests (code, user_id, est_weight_kg, address, phone, time_slot, status, verified_weight_kg, picked_up_at) values
  ('WP-UJI-0001', '51111111-1111-4111-8111-111111111111', 8, 'Jl. Uji Peringkat No. 1, Surabaya', '081234567890', 'morning', 'ready', 8.4, now()),
  ('WP-UJI-0002', '51111111-1111-4111-8111-111111111111', 5, 'Jl. Uji Peringkat No. 1, Surabaya', '081234567890', 'morning', 'waiting', null, null);

do $$
declare
  a uuid := '51111111-1111-4111-8111-111111111111';
  b uuid := '52222222-2222-4222-8222-222222222222';
  c uuid := '53333333-3333-4333-8333-333333333333';
  adm uuid := '54444444-4444-4444-8444-444444444444';
  r jsonb; ok boolean;
begin
  -- 1. Nama publik pendek
  assert _public_name('Alya Putri', null) = 'Alya P.', '1a';
  assert _public_name('Dewi', null) = 'Dewi', '1b';
  assert _public_name('', 'citra_x') = '@citra_x', '1c';
  assert _public_name('  ', null) = 'Pengguna WasteUp', '1d';

  -- 2. Tanpa login & periode salah ditolak
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '', true);
  begin perform leaderboard('month'); ok := false; exception when insufficient_privilege then ok := true; end;
  assert ok, '2a tanpa login';
  perform set_config('request.jwt.claim.sub', a::text, true);
  begin perform leaderboard('minggu'); ok := false; exception when invalid_parameter_value then ok := true; end;
  assert ok, '2b periode';

  -- 3. Bulan ini, sebelum Citra menyembunyikan diri: Bima 5, Citra 4, Alya 3 (botol ditolak tidak dihitung)
  r := leaderboard('month');
  assert r->'top'->0->>'name' = 'Bima S.' and (r->'top'->0->>'rank')::int = 1, '3a ' || (r->'top')::text;
  assert r->'top'->1->>'name' = '@citra_x', '3b';
  assert r->'top'->2->>'name' = 'Alya P.' and (r->'top'->2->>'me')::boolean, '3c';
  assert (r->'me'->>'rank')::int = 3 and (r->'me'->>'bottles')::int = 3, '3d ' || (r->'me')::text;
  assert (r->'impact'->>'machine_weight_g')::numeric = 60, '3e';
  assert (r->'impact'->>'pickup_kg')::numeric = 8.4 and (r->'impact'->>'pickups')::int = 1, '3f pickup menunggu tidak dihitung';
  assert (r->'community'->>'bottles')::int = (select month_bottles from base) + 12, '3g komunitas';
  assert r::text not like '%@peringkat.uji%', '3h tidak ada email';

  -- 4. Citra keluar dari papan peringkat (kolom yang boleh diubah sendiri)
  perform set_config('request.jwt.claim.sub', c::text, true);
  update profiles set show_on_leaderboard = false where id = c;
  r := leaderboard('month');
  assert (r->'top')::text not like '%citra%', '4a tersembunyi';
  assert (r->'me'->>'show')::boolean = false and (r->'me'->>'rank')::int = 2, '4b posisi seandainya tampil ' || (r->'me')::text;
  perform set_config('request.jwt.claim.sub', a::text, true);
  r := leaderboard('month');
  assert (r->'me'->>'rank')::int = 2, '4c Alya naik ke 2';
  assert jsonb_array_length(r->'top') = 2, '4d';

  -- 5. Sepanjang waktu: Alya 5 botol (100 g) mengalahkan Bima 5 botol (75 g) lewat berat
  r := leaderboard('all');
  assert r->'top'->0->>'name' = 'Alya P.' and (r->'me'->>'rank')::int = 1, '5a ' || (r->'top')::text;
  assert (r->'me'->>'bottles')::int = 5, '5b';

  -- 6. Laporan admin hanya untuk admin
  begin perform admin_impact_report(null); ok := false; exception when insufficient_privilege then ok := true; end;
  assert ok, '6a bukan admin';
  perform set_config('request.jwt.claim.sub', adm::text, true);
  r := admin_impact_report('2026-03-20');
  assert (r->>'active_users')::int = 1 and (r->>'regular_users')::int = 1, '6b ' || r::text;
  assert (r->>'bottles')::int = 2 and (r->>'visits')::int = 2, '6c';
  assert (r->>'machine_weight_kg')::numeric = 0.04, '6d';
  assert (r->>'redeemers')::int = 1 and (r->>'returned_after_redeem')::int = 1, '6e';
  assert r::text not like '%peringkat.uji%' and r::text not like '%5111%', '6f tanpa data per orang';
  r := admin_impact_report(null);
  assert (r->>'pickup_kg')::numeric >= 8.4, '6g penjemputan bulan ini';

  -- 7. Kolom lain di profil tetap tidak bisa diubah sendiri
  perform set_config('request.jwt.claim.sub', a::text, true);
  begin update profiles set email = 'x@y.z' where id = a; ok := false; exception when insufficient_privilege then ok := true; end;
  assert ok, '7 email terkunci';

  raise notice 'feedback_flow: semua skenario lulus';
end $$;

rollback;
