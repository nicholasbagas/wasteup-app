-- =============================================================================
-- WasteUp — urutan ledger yang pasti + aktivitas dompet per struk (Des 2026, hasil uji QA)
--
-- Masalah: semua botol dalam satu struk dikreditkan dalam satu transaksi database, sehingga created_at-nya
-- sama persis. Mengurutkan hanya dengan created_at membuat urutan baris acak (saldo berjalan tampak
-- terbalik), dan "transaksi terakhir" hanya mengambil satu botol (+14), bukan total struk (+158).
--
-- Perbaikan:
--   1. point_ledger.seq: nomor urut yang selalu naik → urutkan dengan (created_at desc, seq desc).
--   2. View wallet_activity: SATU sumber "transaksi" untuk semua layar. Kredit setoran dikelompokkan per
--      struk/sesi (deposits.session_id); penukaran, pengembalian, dan penyesuaian tetap satu baris.
--      security_invoker → RLS tabel asal tetap berlaku (pengguna hanya melihat miliknya sendiri).
-- Tidak mengubah rumus poin, verifikasi QR, atau isi ledger.
-- =============================================================================

alter table public.point_ledger add column seq bigint generated always as identity;
create index point_ledger_user_order_idx on public.point_ledger (user_id, created_at desc, seq desc);

create view public.wallet_activity with (security_invoker = true) as
select
  coalesce(d.session_id::text, l.id::text)                                   as group_key,
  l.user_id,
  case when l.transaction_type in ('deposit', 'claim') then 'deposit' else l.transaction_type end as kind,
  d.session_id,
  sum(l.points_change)::int                                                  as points,
  count(*) filter (where l.transaction_type in ('deposit', 'claim'))::int    as bottles,
  max(l.created_at)                                                          as created_at,
  max(l.seq)                                                                 as last_seq,
  (array_agg(l.balance_after order by l.seq desc))[1]                        as balance_after,
  (array_agg(l.reference_id order by l.seq desc))[1]                         as reference_id,
  (array_agg(l.note order by l.seq desc))[1]                                 as note,
  min(m.machine_name)                                                        as machine_name
from public.point_ledger l
left join public.deposits d on l.transaction_type in ('deposit', 'claim') and d.id = l.reference_id
left join public.machines m on m.id = d.machine_id
group by coalesce(d.session_id::text, l.id::text), l.user_id,
         case when l.transaction_type in ('deposit', 'claim') then 'deposit' else l.transaction_type end, d.session_id;

grant select on public.wallet_activity to authenticated;
revoke all on public.wallet_activity from anon;
