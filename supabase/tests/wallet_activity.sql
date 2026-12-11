-- Uji urutan ledger & view wallet_activity (migrasi 20261211020000_wallet_activity.sql). Dibatalkan di akhir.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/wallet_activity.sql
\set QUIET on
begin;
insert into auth.users (id, email) values ('61111111-1111-4111-8111-111111111111', 'struk@aktivitas.uji'),
  ('62222222-2222-4222-8222-222222222222', 'lain@aktivitas.uji');
insert into machines (id, machine_code, machine_name) values ('6aaaaaaa-0000-4000-8000-000000000001', 'WST-TST-0902', 'Mesin uji aktivitas');
insert into sessions (id, user_id, machine_id, origin, session_status) values
  ('6b000000-0000-4000-8000-00000000000a', '61111111-1111-4111-8111-111111111111', '6aaaaaaa-0000-4000-8000-000000000001', 'app', 'ended');
-- Satu struk berisi 4 botol: +14, +28, +58, +58 (= +158), dikreditkan dalam SATU transaksi seperti api_claim_receipt.
insert into deposits (id, local_id, session_id, user_id, machine_id, weight_g, weight_used_g, accepted, points, status) values
  ('6d000000-0000-4000-8000-000000000001', 'AKT1', '6b000000-0000-4000-8000-00000000000a', '61111111-1111-4111-8111-111111111111', '6aaaaaaa-0000-4000-8000-000000000001', 14, 14, true, 14, 'pending'),
  ('6d000000-0000-4000-8000-000000000002', 'AKT2', '6b000000-0000-4000-8000-00000000000a', '61111111-1111-4111-8111-111111111111', '6aaaaaaa-0000-4000-8000-000000000001', 16, 16, true, 28, 'pending'),
  ('6d000000-0000-4000-8000-000000000003', 'AKT3', '6b000000-0000-4000-8000-00000000000a', '61111111-1111-4111-8111-111111111111', '6aaaaaaa-0000-4000-8000-000000000001', 35, 35, true, 58, 'pending'),
  ('6d000000-0000-4000-8000-000000000004', 'AKT4', '6b000000-0000-4000-8000-00000000000a', '61111111-1111-4111-8111-111111111111', '6aaaaaaa-0000-4000-8000-000000000001', 35, 35, true, 58, 'pending');
select _credit_deposit('6d000000-0000-4000-8000-000000000001', 'deposit');
select _credit_deposit('6d000000-0000-4000-8000-000000000002', 'deposit');
select _credit_deposit('6d000000-0000-4000-8000-000000000003', 'deposit');
select _credit_deposit('6d000000-0000-4000-8000-000000000004', 'deposit');

do $$
declare u uuid := '61111111-1111-4111-8111-111111111111'; top record;
begin
  -- 1. Semua baris punya created_at yang sama (satu transaksi): inilah penyebab urutan acak sebelumnya.
  assert (select count(distinct created_at) from point_ledger where user_id = u) = 1, '1 created_at sama';

  -- 2. Urutan (created_at desc, seq desc): baris teratas = botol terakhir; saldo berjalan konsisten.
  select points_change, balance_after into top from point_ledger where user_id = u order by created_at desc, seq desc limit 1;
  assert top.points_change = 58 and top.balance_after = (select balance from wallets where user_id = u), '2a ' || top::text;
  assert not exists (
    select 1 from (select balance_after, points_change, lead(balance_after) over (order by created_at desc, seq desc) as nxt
                   from point_ledger where user_id = u) x
    where nxt is not null and balance_after - points_change <> nxt), '2b saldo berjalan konsisten';

  -- 3. View: satu struk = satu aktivitas +158, 4 botol (dilihat sebagai pengguna itu sendiri).
  perform set_config('request.jwt.claim.sub', u::text, true);
  set local role authenticated;
  assert (select count(*) from wallet_activity) = 1, '3a satu baris';
  assert (select points from wallet_activity) = 158 and (select bottles from wallet_activity) = 4, '3b +158 / 4 botol';
  assert (select balance_after from wallet_activity) = (select balance from wallets where user_id = u), '3c saldo akhir';
  assert (select session_id from wallet_activity) = '6b000000-0000-4000-8000-00000000000a', '3d sesi';

  -- 4. Pengguna lain tidak melihat aktivitas ini (RLS lewat security_invoker).
  perform set_config('request.jwt.claim.sub', '62222222-2222-4222-8222-222222222222', true);
  assert (select count(*) from wallet_activity) = 0, '4 RLS';
  raise notice 'wallet_activity: semua skenario lulus';
end $$;
rollback;
