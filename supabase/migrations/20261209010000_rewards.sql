-- WasteUp — penukaran poin ke e-wallet / voucher belanja.
-- Prinsip:
--   * Poin dipotong di SERVER, atomik, lewat ledger (jenis 'redeem'). Tidak ada konversi otomatis ke uang:
--     setiap penukaran berstatus 'processing' sampai tim WasteUp memprosesnya (kirim saldo / kode voucher).
--   * Bila ditolak admin, poin dikembalikan penuh lewat ledger (jenis 'redeem_refund').
--   * Katalog (provider, nominal, harga poin) diatur admin; tidak ada harga yang ditanam di aplikasi.

alter table public.point_ledger drop constraint if exists point_ledger_transaction_type_check;
alter table public.point_ledger add constraint point_ledger_transaction_type_check
  check (transaction_type in ('deposit','claim','admin_adjustment','redeem','redeem_refund'));

create table public.rewards (
  id            uuid primary key default gen_random_uuid(),
  category      text not null check (category in ('ewallet','voucher')),
  provider      text not null check (char_length(provider) between 2 and 40),
  title         text not null check (char_length(title) between 3 and 80),
  nominal_rp    integer not null check (nominal_rp > 0),
  cost_points   integer not null check (cost_points > 0),
  -- Data tujuan yang diminta saat menukar: nomor HP (e-wallet) atau email akun (voucher).
  target_kind   text not null check (target_kind in ('phone','email')),
  brand_color   text not null default '#2FB866' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  image_url     text,
  description   text not null default '',
  stock         integer check (stock is null or stock >= 0),
  active_status boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index rewards_list_idx on public.rewards (category, provider, sort_order, nominal_rp);

create table public.redemptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  reward_id       uuid not null references public.rewards (id),
  -- Salinan hadiah saat ditukar, agar riwayat tidak berubah bila katalog diedit.
  reward_snapshot jsonb not null,
  points          integer not null check (points > 0),
  target          text not null,
  status          text not null default 'processing' check (status in ('processing','completed','rejected')),
  voucher_code    text,
  admin_note      text,
  processed_by    uuid references auth.users (id),
  processed_at    timestamptz,
  created_at      timestamptz not null default now()
);
create index redemptions_user_idx on public.redemptions (user_id, created_at desc);
create index redemptions_status_idx on public.redemptions (status, created_at);

-- ---------------------------------------------------------------------------
-- Pengguna: ajukan penukaran
-- ---------------------------------------------------------------------------
create or replace function public.redeem_reward(p_reward_id uuid, p_target text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r public.rewards%rowtype;
  v_balance integer;
  v_target text := trim(coalesce(p_target, ''));
  v_id uuid := gen_random_uuid();
  v_after integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'message', 'Silakan masuk dulu.');
  end if;
  select * into r from public.rewards where id = p_reward_id for update;
  if not found or not r.active_status then
    return jsonb_build_object('ok', false, 'code', 'REWARD_UNAVAILABLE', 'message', 'Hadiah ini sedang tidak tersedia.');
  end if;
  if r.stock is not null and r.stock <= 0 then
    return jsonb_build_object('ok', false, 'code', 'OUT_OF_STOCK', 'message', 'Stok hadiah ini sedang habis.');
  end if;
  if r.target_kind = 'phone' then
    v_target := regexp_replace(v_target, '[\s-]', '', 'g');
    if v_target ~ '^\+62' then v_target := '0' || substr(v_target, 4); end if;
    if v_target ~ '^62' then v_target := '0' || substr(v_target, 3); end if;
    if v_target !~ '^08[0-9]{8,11}$' then
      return jsonb_build_object('ok', false, 'code', 'INVALID_TARGET', 'message', 'Nomor HP tidak valid. Contoh: 081234567890.');
    end if;
  else
    v_target := lower(v_target);
    if v_target !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_target) > 120 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_TARGET', 'message', 'Email tidak valid.');
    end if;
  end if;
  -- Batasi antrean agar tidak disalahgunakan: maksimal 3 penukaran yang masih diproses.
  if (select count(*) from public.redemptions where user_id = v_uid and status = 'processing') >= 3 then
    return jsonb_build_object('ok', false, 'code', 'TOO_MANY_PENDING', 'message', 'Masih ada 3 penukaran yang sedang diproses. Tunggu sampai selesai.');
  end if;
  insert into public.wallets (user_id) values (v_uid) on conflict do nothing;
  select balance into v_balance from public.wallets where user_id = v_uid for update;
  if v_balance < r.cost_points then
    return jsonb_build_object('ok', false, 'code', 'INSUFFICIENT_POINTS', 'message', 'Poin kamu belum cukup.',
      'balance', v_balance, 'needed', r.cost_points);
  end if;
  insert into public.redemptions (id, user_id, reward_id, reward_snapshot, points, target)
  values (v_id, v_uid, r.id, jsonb_build_object('category', r.category, 'provider', r.provider, 'title', r.title,
    'nominal_rp', r.nominal_rp, 'cost_points', r.cost_points, 'brand_color', r.brand_color, 'target_kind', r.target_kind),
    r.cost_points, v_target);
  v_after := public._ledger_apply(v_uid, 'redeem', v_id, -r.cost_points, 'Penukaran: ' || r.title, v_uid);
  if r.stock is not null then
    update public.rewards set stock = stock - 1, updated_at = now() where id = r.id;
  end if;
  return jsonb_build_object('ok', true, 'redemption_id', v_id, 'status', 'processing',
    'points', r.cost_points, 'balance_after', v_after);
end $$;

-- ---------------------------------------------------------------------------
-- Admin: selesaikan / tolak (tolak = poin kembali)
-- ---------------------------------------------------------------------------
create or replace function public.admin_complete_redemption(p_id uuid, p_code text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.redemptions%rowtype;
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  select * into x from public.redemptions where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penukaran tidak ditemukan.');
  end if;
  if x.status <> 'processing' then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_PROCESSED', 'message', 'Penukaran ini sudah diproses.');
  end if;
  update public.redemptions set status = 'completed', voucher_code = nullif(trim(coalesce(p_code, '')), ''),
    admin_note = nullif(trim(coalesce(p_note, '')), ''), processed_by = auth.uid(), processed_at = now()
  where id = p_id;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, reason, details)
  values (auth.uid(), 'complete_redemption', 'redemptions', p_id, x.user_id, coalesce(nullif(trim(p_note), ''), 'penukaran diselesaikan'),
    jsonb_build_object('points', x.points, 'reward', x.reward_snapshot));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_reject_redemption(p_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.redemptions%rowtype; v_after integer;
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_reason), '')) < 10 then
    return jsonb_build_object('ok', false, 'code', 'REASON_REQUIRED', 'message', 'Alasan wajib diisi (minimal 10 karakter).');
  end if;
  select * into x from public.redemptions where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penukaran tidak ditemukan.');
  end if;
  if x.status <> 'processing' then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_PROCESSED', 'message', 'Penukaran ini sudah diproses.');
  end if;
  update public.redemptions set status = 'rejected', admin_note = trim(p_reason), processed_by = auth.uid(), processed_at = now()
  where id = p_id;
  v_after := public._ledger_apply(x.user_id, 'redeem_refund', p_id, x.points, 'Pengembalian poin: ' || trim(p_reason), auth.uid());
  -- Pengembalian bukan "poin baru": koreksi total masuk/keluar.
  update public.wallets set total_earned = total_earned - x.points, total_spent = greatest(total_spent - x.points, 0)
  where user_id = x.user_id;
  update public.rewards set stock = stock + 1, updated_at = now() where id = x.reward_id and stock is not null;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, points_change, reason)
  values (auth.uid(), 'reject_redemption', 'redemptions', p_id, x.user_id, x.points, trim(p_reason));
  return jsonb_build_object('ok', true, 'balance_after', v_after);
end $$;

-- Satu pengembalian per penukaran (pengaman tambahan di atas cek status).
create unique index point_ledger_one_refund_per_redemption on public.point_ledger (reference_id)
  where transaction_type = 'redeem_refund';

create trigger rewards_audit after insert or update or delete on public.rewards
  for each row execute function public.tg_audit_admin_change();

-- ---------------------------------------------------------------------------
-- RLS & hak akses
-- ---------------------------------------------------------------------------
alter table public.rewards enable row level security;
alter table public.redemptions enable row level security;

create policy rewards_select on public.rewards for select to authenticated
  using (active_status or public.is_admin());
create policy rewards_admin_ins on public.rewards for insert to authenticated with check (public.is_admin());
create policy rewards_admin_upd on public.rewards for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy redemptions_select on public.redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.rewards, public.redemptions from anon, authenticated;
grant select on public.rewards, public.redemptions to authenticated;
grant insert, update on public.rewards to authenticated;
grant all on public.rewards, public.redemptions to service_role;

revoke execute on function public.redeem_reward(uuid, text) from public, anon;
revoke execute on function public.admin_complete_redemption(uuid, text, text) from public, anon;
revoke execute on function public.admin_reject_redemption(uuid, text) from public, anon;
grant execute on function public.redeem_reward(uuid, text) to authenticated;
grant execute on function public.admin_complete_redemption(uuid, text, text) to authenticated;
grant execute on function public.admin_reject_redemption(uuid, text) to authenticated;
grant execute on function public.redeem_reward(uuid, text), public.admin_complete_redemption(uuid, text, text),
  public.admin_reject_redemption(uuid, text) to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.redemptions;
  end if;
end $$;
