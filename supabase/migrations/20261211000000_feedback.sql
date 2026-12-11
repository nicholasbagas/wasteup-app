-- =============================================================================
-- WasteUp — Umpan balik: papan peringkat, rekap dampak, laporan admin (Des 2026)
--
-- Menyelaraskan aplikasi dengan makalah OPI "Tong Sampah Anorganik dengan Sistem Penambahan Poin":
--   * langkah 6 "Umpan balik: riwayat, dampak, papan peringkat"
--   * prinsip "Pengakuan sosial" (Tabel 4) → papan peringkat
--   * Saran no. 1 (indikator uji coba) → laporan admin agregat
-- Semua angka dihitung di server dari setoran yang SUDAH berhasil (accepted & status success) dan
-- penjemputan yang beratnya sudah diverifikasi petugas (status ready). Tidak ada angka dari klien.
-- Papan peringkat hanya memuat nama pendek (nama depan + inisial); pengguna bisa keluar dari daftar.
-- Laporan admin hanya agregat, tidak berisi data per orang (UU PDP).
-- =============================================================================

alter table public.profiles add column show_on_leaderboard boolean not null default true;
grant update (show_on_leaderboard) on public.profiles to authenticated;

-- Nama yang tampil di papan peringkat: "Alya P." atau "@alya" atau "Pengguna WasteUp".
create or replace function public._public_name(p_full text, p_username text)
returns text language sql immutable as $$
  select case
    when coalesce(btrim(p_full), '') <> '' then
      split_part(btrim(p_full), ' ', 1)
      || coalesce(' ' || nullif(upper(left(split_part(btrim(p_full), ' ', 2), 1)), '') || '.', '')
    when p_username is not null then '@' || p_username
    else 'Pengguna WasteUp'
  end
$$;

-- Awal bulan berjalan menurut WIB.
create or replace function public._month_start_wib(p_at timestamptz default now())
returns timestamptz language sql stable as $$
  select date_trunc('month', p_at at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
$$;

-- -----------------------------------------------------------------------------
-- Papan peringkat + rekap dampak untuk pengguna yang masuk.
--   p_period: 'month' (bulan ini, WIB) atau 'all' (sepanjang waktu).
--   Peringkat = jumlah botol diterima mesin (bukan poin: poin bisa disesuaikan admin atau ditukar).
-- -----------------------------------------------------------------------------
create or replace function public.leaderboard(p_period text default 'month')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  since timestamptz;
  v_top jsonb; v_me jsonb; v_impact jsonb; v_community jsonb;
  my_b int; my_w numeric; my_show boolean; my_rank int;
begin
  if me is null then
    raise exception 'harus masuk' using errcode = '42501';
  end if;
  if p_period not in ('month', 'all') then
    raise exception 'periode tidak dikenal' using errcode = '22023';
  end if;
  since := case when p_period = 'month' then public._month_start_wib() end;

  with agg as (
    select d.user_id, count(*)::int as bottles, coalesce(sum(coalesce(d.weight_used_g, d.weight_g)), 0) as weight_g
    from deposits d
    where d.accepted and d.status = 'success' and d.user_id is not null
      and (since is null or d.created_at >= since)
    group by d.user_id
  ), visible as (
    select a.*, p.full_name, p.username,
           rank() over (order by a.bottles desc, a.weight_g desc) as rnk
    from agg a join profiles p on p.id = a.user_id
    where p.show_on_leaderboard
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'rank', rnk, 'name', public._public_name(full_name, username),
           'bottles', bottles, 'weight_g', round(weight_g, 1), 'me', user_id = me) order by rnk, user_id), '[]'::jsonb)
    into v_top
  from (select * from visible order by rnk, user_id limit 20) t;

  select coalesce(a.bottles, 0), coalesce(a.weight_g, 0), p.show_on_leaderboard
    into my_b, my_w, my_show
  from profiles p
  left join (
    select count(*)::int as bottles, coalesce(sum(coalesce(weight_used_g, weight_g)), 0) as weight_g
    from deposits where accepted and status = 'success' and user_id = me
      and (since is null or created_at >= since)
  ) a on true
  where p.id = me;

  -- Peringkatmu di antara pengguna yang tampil (bila kamu menyembunyikan diri: posisimu seandainya tampil).
  if coalesce(my_b, 0) > 0 then
    select 1 + count(*) into my_rank
    from (
      select d.user_id, count(*) as b, coalesce(sum(coalesce(d.weight_used_g, d.weight_g)), 0) as w
      from deposits d join profiles p on p.id = d.user_id
      where d.accepted and d.status = 'success' and p.show_on_leaderboard and d.user_id <> me
        and (since is null or d.created_at >= since)
      group by d.user_id
    ) o
    where o.b > my_b or (o.b = my_b and o.w > my_w);
  end if;

  v_me := jsonb_build_object('rank', my_rank, 'bottles', coalesce(my_b, 0), 'weight_g', round(coalesce(my_w, 0), 1),
                             'show', coalesce(my_show, true));

  -- Rekap dampak pribadi: botol lewat mesin + berat penjemputan yang sudah diverifikasi petugas.
  select jsonb_build_object(
    'bottles', coalesce(my_b, 0),
    'machine_weight_g', round(coalesce(my_w, 0), 1),
    'pickup_kg', coalesce((select sum(verified_weight_kg) from pickup_requests
                           where user_id = me and status = 'ready' and (since is null or picked_up_at >= since)), 0),
    'pickups', (select count(*) from pickup_requests
                where user_id = me and status = 'ready' and (since is null or picked_up_at >= since)))
    into v_impact;

  -- Total komunitas (semua pengguna, agregat saja).
  select jsonb_build_object(
    'bottles', (select count(*) from deposits where accepted and status = 'success' and (since is null or created_at >= since)),
    'machine_weight_g', (select round(coalesce(sum(coalesce(weight_used_g, weight_g)), 0), 1) from deposits
                         where accepted and status = 'success' and (since is null or created_at >= since)),
    'pickup_kg', (select coalesce(sum(verified_weight_kg), 0) from pickup_requests
                  where status = 'ready' and (since is null or picked_up_at >= since)),
    'contributors', (select count(distinct user_id) from deposits
                     where accepted and status = 'success' and user_id is not null and (since is null or created_at >= since)))
    into v_community;

  return jsonb_build_object('period', p_period, 'since', since, 'top', v_top, 'me', v_me,
                            'impact', v_impact, 'community', v_community);
end $$;

-- -----------------------------------------------------------------------------
-- Laporan admin per bulan (WIB): indikator dari Saran makalah, hanya angka agregat.
--   p_month: tanggal mana pun di bulan yang dilaporkan (default bulan ini).
--   "Rutin" = menyetor di minimal 2 minggu berbeda dalam bulan itu (definisi kerja, bisa diubah).
-- -----------------------------------------------------------------------------
create or replace function public.admin_impact_report(p_month date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  m0 timestamptz; m1 timestamptz;
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  m0 := date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date)::timestamp) at time zone 'Asia/Jakarta';
  m1 := (date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date)::timestamp) + interval '1 month')
        at time zone 'Asia/Jakarta';

  with dep as (
    select user_id, session_id, created_at, coalesce(weight_used_g, weight_g) as w
    from deposits where accepted and status = 'success' and created_at >= m0 and created_at < m1
  ), per_user as (
    select user_id, count(*) as bottles, count(distinct session_id) as visits,
           count(distinct date_trunc('week', created_at at time zone 'Asia/Jakarta')) as weeks
    from dep where user_id is not null group by user_id
  ), first_redeem as (
    select user_id, min(created_at) as at from redemptions where status <> 'rejected' group by user_id
  )
  select jsonb_build_object(
    'month_start', m0, 'month_end', m1,
    'registered_users', (select count(*) from profiles where created_at < m1),
    'active_users', (select count(*) from per_user),
    'regular_users', (select count(*) from per_user where weeks >= 2),
    'bottles', (select count(*) from dep),
    'visits', (select count(distinct session_id) from dep),
    'anonymous_bottles', (select count(*) from dep where user_id is null),
    'avg_visits_per_active', (select round(avg(visits), 2) from per_user),
    'avg_bottles_per_active', (select round(avg(bottles), 2) from per_user),
    'machine_weight_kg', (select round(coalesce(sum(w), 0) / 1000.0, 2) from dep),
    'pickup_kg', (select coalesce(sum(verified_weight_kg), 0) from pickup_requests
                  where status = 'ready' and picked_up_at >= m0 and picked_up_at < m1),
    'pickups_done', (select count(*) from pickup_requests where status = 'ready' and picked_up_at >= m0 and picked_up_at < m1),
    -- Sejak awal sampai akhir bulan ini: dari yang pernah menukar poin, berapa yang kembali menyetor sesudahnya.
    'redeemers', (select count(*) from first_redeem where at < m1),
    'returned_after_redeem', (select count(*) from first_redeem f where f.at < m1 and exists (
        select 1 from deposits d where d.user_id = f.user_id and d.accepted and d.status = 'success'
          and d.created_at > f.at and d.created_at < m1)))
    into v;
  return v;
end $$;

grant execute on function public.leaderboard(text) to authenticated;
grant execute on function public.admin_impact_report(date) to authenticated;
