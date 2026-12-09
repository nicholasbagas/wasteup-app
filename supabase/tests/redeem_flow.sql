-- Uji alur penukaran poin di Postgres lokal (setelah 00_local_stub.sql, migrasi, seed).
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/redeem_flow.sql
\set QUIET on
insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'user@uji.id'),
  ('22222222-2222-4222-8222-222222222222', 'admin@uji.id'), ('33333333-3333-4333-8333-333333333333', 'lain@uji.id');
insert into public.admin_users (user_id) values ('22222222-2222-4222-8222-222222222222');
-- Saldo awal 30.000 poin (via jalur admin resmi, agar ledger konsisten).
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
set role authenticated;
select public.admin_adjust_points('11111111-1111-4111-8111-111111111111', 30000, 'saldo awal untuk uji penukaran');
reset role;

do $$
declare
  u uuid := '11111111-1111-4111-8111-111111111111';
  dana25 uuid; dana50 uuid; shopee25 uuid; r jsonb; rid uuid; rid2 uuid; bal int; n int;
begin
  select id into dana25 from rewards where title = 'Saldo DANA Rp25.000';
  select id into dana50 from rewards where title = 'Saldo DANA Rp50.000';
  select id into shopee25 from rewards where title = 'Voucher Shopee Rp25.000';

  perform set_config('request.jwt.claim.sub', u::text, true);
  set local role authenticated;

  -- 1. Nomor HP salah → ditolak, saldo tetap
  r := redeem_reward(dana25, '12345');
  assert r->>'code' = 'INVALID_TARGET', '1: ' || r::text;
  -- 2. Poin kurang → ditolak
  r := redeem_reward(dana50, '081234567890');
  assert r->>'code' = 'INSUFFICIENT_POINTS' and (r->>'needed')::int = 50000, '2: ' || r::text;
  -- 3. Berhasil: +62 dinormalisasi, poin terpotong 25.000
  r := redeem_reward(dana25, '+62 812-3456-7890');
  assert (r->>'ok')::boolean and (r->>'balance_after')::int = 5000, '3: ' || r::text;
  rid := (r->>'redemption_id')::uuid;
  assert (select target from redemptions where id = rid) = '081234567890', '3b normalisasi nomor';
  assert (select status from redemptions where id = rid) = 'processing', '3c status';
  -- 4. Saldo tidak cukup lagi untuk voucher 25.000
  r := redeem_reward(shopee25, 'user@uji.id');
  assert r->>'code' = 'INSUFFICIENT_POINTS', '4: ' || r::text;
  -- 5. Pengguna tidak bisa menulis langsung ke tabel/ledger
  begin
    insert into redemptions (user_id, reward_id, reward_snapshot, points, target) values (u, dana25, '{}', 1, 'x');
    raise exception '5 seharusnya ditolak';
  exception when insufficient_privilege then null; end;
  begin
    update wallets set balance = 999999 where user_id = u;
    raise exception '5b seharusnya ditolak';
  exception when insufficient_privilege then null; end;
  -- 6. Pengguna bukan admin tidak bisa menyelesaikan/menolak
  begin
    perform admin_reject_redemption(rid, 'coba tolak sendiri');
    raise exception '6 seharusnya ditolak';
  exception when insufficient_privilege then null; end;
  -- 7. Pengguna lain tidak melihat penukaran ini
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
  select count(*) into n from redemptions;
  assert n = 0, '7 RLS: ' || n;

  -- 8. Admin menolak → poin kembali penuh, sekali saja
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  r := admin_reject_redemption(rid, 'nomor DANA tidak terdaftar');
  assert (r->>'ok')::boolean and (r->>'balance_after')::int = 30000, '8: ' || r::text;
  r := admin_reject_redemption(rid, 'nomor DANA tidak terdaftar');
  assert r->>'code' = 'ALREADY_PROCESSED', '8b: ' || r::text;
  select balance into bal from wallets where user_id = u;
  assert bal = 30000, '8c saldo ' || bal;
  assert (select total_earned from wallets where user_id = u) = 30000, '8d total_earned';
  assert (select total_spent from wallets where user_id = u) = 0, '8e total_spent';

  -- 9. Ajukan lagi lalu admin selesaikan dengan kode
  perform set_config('request.jwt.claim.sub', u::text, true);
  r := redeem_reward(shopee25, ' User@Uji.ID ');
  assert (r->>'ok')::boolean, '9: ' || r::text;
  rid2 := (r->>'redemption_id')::uuid;
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
  r := admin_complete_redemption(rid2, 'SHP-ABC-123', 'dikirim via email');
  assert (r->>'ok')::boolean, '9b: ' || r::text;
  perform set_config('request.jwt.claim.sub', u::text, true);
  assert (select status || '|' || voucher_code || '|' || target from redemptions where id = rid2) = 'completed|SHP-ABC-123|user@uji.id', '9c';
  select balance into bal from wallets where user_id = u;
  assert bal = 5000, '9d saldo ' || bal;
  -- 10. Ledger konsisten dengan saldo
  assert (select sum(points_change) from point_ledger where user_id = u) = bal, '10 ledger';
  assert (select count(*) from point_ledger where user_id = u and transaction_type = 'redeem') = 2, '10b';
  assert (select count(*) from point_ledger where user_id = u and transaction_type = 'redeem_refund') = 1, '10c';
  raise notice 'redeem_flow: 10 skenario lulus';
end $$;
