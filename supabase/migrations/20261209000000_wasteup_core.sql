-- =============================================================================
-- WasteUp Smart Recycling — skema inti (Supabase / PostgreSQL)
-- Sumber kebenaran saldo poin = tabel wallets + point_ledger di bawah ini.
-- Semua perubahan saldo HANYA lewat fungsi SECURITY DEFINER; klien tidak punya
-- hak INSERT/UPDATE/DELETE langsung pada tabel poin.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Profil & peran
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  full_name    text not null default '' check (char_length(full_name) <= 80),
  username     text unique check (username ~ '^[a-z0-9_.]{3,24}$'),
  email        text,
  avatar_url   text,
  notify_push  boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.admin_users (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 2. Mesin RVM
-- ---------------------------------------------------------------------------
create table public.machines (
  id                 uuid primary key default gen_random_uuid(),
  machine_code       text not null unique check (machine_code ~ '^WST-[A-Z]{3}-[0-9]{4}$'),
  machine_name       text not null,
  location           text not null default '',
  latitude           double precision check (latitude between -90 and 90),
  longitude          double precision check (longitude between -180 and 180),
  online_status      text not null default 'offline' check (online_status in ('online','offline')),
  last_seen_at       timestamptz,
  fill_percentage    numeric(5,2) not null default 0 check (fill_percentage between 0 and 100),
  operational_status text not null default 'active'
                     check (operational_status in ('active','full','maintenance','inactive')),
  firmware_version   text,
  created_at         timestamptz not null default now()
);

-- Secret HMAC 32 byte per mesin. RLS aktif TANPA policy => hanya service_role.
create table public.machine_secrets (
  machine_id uuid primary key references public.machines (id) on delete cascade,
  secret_hex text not null check (secret_hex ~ '^[0-9a-f]{64}$'),
  rotated_at timestamptz not null default now()
);

-- Jendela QR sesi (30 dtk) yang sudah dipakai => QR tidak bisa dipakai ulang.
create table public.qr_session_tokens (
  machine_id  uuid not null references public.machines (id) on delete cascade,
  time_window bigint not null,
  used_by     uuid not null references auth.users (id) on delete cascade,
  used_at     timestamptz not null default now(),
  primary key (machine_id, time_window)
);

-- ---------------------------------------------------------------------------
-- 3. Kampanye & produk
-- ---------------------------------------------------------------------------
create table public.campaigns (
  id            uuid primary key default gen_random_uuid(),
  campaign_name text not null,
  multiplier    numeric(4,2) not null check (multiplier > 0 and multiplier <= 5),
  start_date    timestamptz not null,
  end_date      timestamptz not null,
  active_status boolean not null default true,
  machine_id    uuid references public.machines (id) on delete cascade, -- null = semua mesin
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  check (end_date > start_date)
);

create table public.products (
  id             uuid primary key default gen_random_uuid(),
  barcode        text not null unique check (barcode ~ '^[0-9]{8,14}$'),
  product_name   text not null,
  material       text not null check (material in ('PET','HDPE')),
  volume_ml      integer not null check (volume_ml between 50 and 5000),
  empty_weight_g numeric(6,2) not null check (empty_weight_g > 0 and empty_weight_g < 200),
  active_status  boolean not null default true,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Sesi, setoran, klaim
-- ---------------------------------------------------------------------------
create table public.sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid references auth.users (id) on delete set null,
  machine_id        uuid not null references public.machines (id),
  origin            text not null check (origin in ('app','anonymous')),
  device_session_id text check (device_session_id ~ '^[A-Za-z0-9]{4,24}$'),
  session_status    text not null default 'pending'
                    check (session_status in ('pending','active','ended','expired')),
  started_at        timestamptz not null default now(),
  activated_at      timestamptz,
  ended_at          timestamptz,
  end_reason        text,
  last_activity_at  timestamptz not null default now(),
  total_bottles     integer not null default 0,
  total_rejected    integer not null default 0,
  total_weight      numeric(10,2) not null default 0,
  total_volume      integer not null default 0,
  total_points      integer not null default 0,
  unique (machine_id, device_session_id),
  check (origin = 'app' or device_session_id is not null)
);
-- Satu pengguna hanya boleh punya satu sesi app yang hidup.
create unique index sessions_one_live_per_user on public.sessions (user_id)
  where session_status in ('pending','active') and origin = 'app';
-- Satu mesin hanya melayani satu sesi app yang hidup.
create unique index sessions_one_live_per_machine on public.sessions (machine_id)
  where session_status in ('pending','active') and origin = 'app';
create index sessions_user_idx on public.sessions (user_id, started_at desc);

create table public.deposits (
  id                  uuid primary key default gen_random_uuid(),
  local_id            text not null check (local_id ~ '^[A-Za-z0-9_-]{4,40}$'),
  session_id          uuid not null references public.sessions (id),
  user_id             uuid references auth.users (id) on delete set null,
  machine_id          uuid not null references public.machines (id),
  barcode             text,
  product_id          uuid references public.products (id),
  material            text,
  volume_ml           integer,
  weight_g            numeric(7,2),
  weight_used_g       numeric(7,2),
  diameter_mm         numeric(6,1),
  barcode_read        boolean not null default false,
  barcode_factor      numeric(3,2) not null default 0,
  campaign_id         uuid references public.campaigns (id),
  campaign_multiplier numeric(4,2) not null default 1,
  metal_detected      boolean not null default false,
  accepted            boolean not null,
  rejection_code      text,
  rejection_reason    text,
  points              integer not null default 0 check (points between 0 and 120),
  status              text not null check (status in ('pending','success','rejected','awaiting_sync')),
  flagged             boolean not null default false,
  flag_reason         text,
  measured_at         timestamptz,
  created_at          timestamptz not null default now(),
  unique (machine_id, local_id),
  check (accepted or points = 0),
  check (not accepted or points >= 1)
);
create index deposits_user_idx on public.deposits (user_id, created_at desc);
create index deposits_session_idx on public.deposits (session_id);
create index deposits_flagged_idx on public.deposits (flagged) where flagged;

create table public.claims (
  id                uuid primary key default gen_random_uuid(),
  claim_token_hash  text not null unique check (claim_token_hash ~ '^[0-9a-f]{64}$'),
  machine_id        uuid not null references public.machines (id),
  session_id        uuid references public.sessions (id),
  device_session_id text not null,
  claimed_by        uuid references auth.users (id) on delete set null,
  expires_at        timestamptz not null,
  claimed_at        timestamptz not null default now(),
  status            text not null default 'claimed' check (status in ('claimed','rejected'))
);

-- ---------------------------------------------------------------------------
-- 5. Dompet & ledger poin (permanen)
-- ---------------------------------------------------------------------------
create table public.wallets (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  balance        integer not null default 0 check (balance >= 0),
  total_earned   integer not null default 0,
  total_spent    integer not null default 0,
  total_bottles  integer not null default 0,
  total_weight_g numeric(12,2) not null default 0,
  updated_at     timestamptz not null default now()
);

create table public.point_ledger (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  transaction_type text not null check (transaction_type in ('deposit','claim','admin_adjustment','redeem')),
  reference_id     uuid not null,
  points_change    integer not null check (points_change <> 0),
  balance_after    integer not null check (balance_after >= 0),
  note             text,
  created_by       uuid references auth.users (id),
  created_at       timestamptz not null default now()
);
-- Satu setoran hanya bisa menghasilkan SATU kredit poin, lewat jalur apa pun.
create unique index point_ledger_one_credit_per_deposit on public.point_ledger (reference_id)
  where transaction_type in ('deposit','claim');
create index point_ledger_user_idx on public.point_ledger (user_id, created_at desc);

create table public.admin_audit_log (
  id            uuid primary key default gen_random_uuid(),
  admin_id      uuid references auth.users (id),
  action        text not null,
  target_table  text,
  target_id     uuid,
  target_user   uuid,
  points_change integer,
  reason        text not null,
  details       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. Pengaman: ledger & setoran sukses tidak bisa diubah/dihapus
-- ---------------------------------------------------------------------------
create or replace function public.tg_block_ledger_change()
returns trigger language plpgsql as $$
begin
  raise exception 'point_ledger bersifat permanen (append-only)';
end $$;
create trigger point_ledger_immutable before update or delete on public.point_ledger
  for each row execute function public.tg_block_ledger_change();

create or replace function public.tg_protect_deposit()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'setoran tidak boleh dihapus';
  end if;
  if old.status = 'success' then
    raise exception 'setoran yang sudah berhasil tidak boleh diubah';
  end if;
  if new.points <> old.points or new.accepted <> old.accepted or new.local_id <> old.local_id
     or new.machine_id <> old.machine_id then
    raise exception 'nilai setoran tidak boleh diubah';
  end if;
  return new;
end $$;
create trigger deposits_protect before update or delete on public.deposits
  for each row execute function public.tg_protect_deposit();

-- ---------------------------------------------------------------------------
-- 7. Profil + dompet otomatis untuk pengguna baru
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_username text := lower(nullif(new.raw_user_meta_data ->> 'username', ''));
begin
  if v_username is not null and (v_username !~ '^[a-z0-9_.]{3,24}$'
     or exists (select 1 from public.profiles where username = v_username)) then
    v_username := null; -- pengguna bisa mengaturnya nanti di profil
  end if;
  insert into public.profiles (id, full_name, username, email)
  values (new.id, coalesce(left(new.raw_user_meta_data ->> 'full_name', 80), ''), v_username, new.email);
  insert into public.wallets (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 8. Inti poin: tulis ledger + perbarui saldo secara atomik
-- ---------------------------------------------------------------------------
create or replace function public._ledger_apply(
  p_user uuid, p_type text, p_ref uuid, p_delta integer, p_note text, p_by uuid
) returns integer language plpgsql security definer set search_path = public as $$
declare v_balance integer;
begin
  insert into public.wallets (user_id) values (p_user) on conflict do nothing;
  select balance into v_balance from public.wallets where user_id = p_user for update;
  v_balance := v_balance + p_delta;
  if v_balance < 0 then
    raise exception 'saldo tidak boleh negatif' using errcode = 'P0001';
  end if;
  insert into public.point_ledger (user_id, transaction_type, reference_id, points_change, balance_after, note, created_by)
  values (p_user, p_type, p_ref, p_delta, v_balance, p_note, p_by);
  update public.wallets set
    balance = v_balance,
    total_earned = total_earned + greatest(p_delta, 0),
    total_spent  = total_spent  + greatest(-p_delta, 0),
    updated_at = now()
  where user_id = p_user;
  return v_balance;
end $$;

-- Kreditkan satu setoran yang diterima ke pemiliknya (idempoten).
create or replace function public._credit_deposit(p_deposit_id uuid, p_type text)
returns boolean language plpgsql security definer set search_path = public as $$
declare d public.deposits%rowtype;
begin
  select * into d from public.deposits where id = p_deposit_id for update;
  if not found or not d.accepted or d.user_id is null or d.status = 'success' then
    return false;
  end if;
  perform public._ledger_apply(d.user_id, p_type, d.id, d.points, null, null);
  update public.wallets set
    total_bottles = total_bottles + 1,
    total_weight_g = total_weight_g + coalesce(d.weight_g, 0)
  where user_id = d.user_id;
  update public.deposits set status = 'success' where id = d.id;
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- 9. Pemeliharaan sesi
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_sessions()
returns void language plpgsql security definer set search_path = public as $$
begin
  -- QR dipindai tapi mesin tidak mengambil sesi dalam 90 dtk.
  update public.sessions set session_status = 'expired', ended_at = now(), end_reason = 'device_no_pickup'
  where session_status = 'pending' and started_at < now() - interval '90 seconds';
  -- Pengaman server: firmware menutup sesi setelah 60 dtk tanpa botol;
  -- bila mesin putus, server menutupnya setelah 5 menit tanpa aktivitas.
  update public.sessions set session_status = 'ended', ended_at = now(), end_reason = 'server_timeout'
  where session_status = 'active' and last_activity_at < now() - interval '5 minutes';
  update public.machines set online_status = 'offline'
  where online_status = 'online' and (last_seen_at is null or last_seen_at < now() - interval '2 minutes');
end $$;

-- ---------------------------------------------------------------------------
-- 10. Fungsi API (dipanggil Edge Function `api` dengan service_role)
-- ---------------------------------------------------------------------------
create or replace function public.api_machine_auth(p_code text)
returns table (machine_id uuid, secret_hex text, operational_status text)
language sql stable security definer set search_path = public as $$
  select m.id, s.secret_hex, m.operational_status
  from public.machines m join public.machine_secrets s on s.machine_id = m.id
  where m.machine_code = p_code;
$$;

-- POST /app/sessions (setelah tanda tangan QR diverifikasi di Edge Function)
create or replace function public.api_create_app_session(
  p_user uuid, p_machine_code text, p_window bigint, p_now_window bigint
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.machines%rowtype;
  s public.sessions%rowtype;
  v_name text;
begin
  perform public.expire_stale_sessions();

  select * into m from public.machines where machine_code = p_machine_code;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'UNKNOWN_MACHINE', 'message', 'Mesin tidak terdaftar.');
  end if;

  -- QR berlaku untuk jendela saat ini atau satu jendela sebelumnya (maks ~60 dtk).
  if p_window > p_now_window + 1 or p_window < p_now_window - 1 then
    return jsonb_build_object('ok', false, 'code', 'QR_EXPIRED', 'message', 'QR sudah kedaluwarsa. Pindai QR terbaru di layar mesin.');
  end if;

  -- Sesi milik pengguna yang masih hidup.
  select * into s from public.sessions
  where user_id = p_user and origin = 'app' and session_status in ('pending','active');
  if found then
    if s.machine_id = m.id then
      return jsonb_build_object('ok', true, 'resumed', true, 'session_id', s.id);
    end if;
    return jsonb_build_object('ok', false, 'code', 'ACTIVE_SESSION_ELSEWHERE',
      'message', 'Kamu masih punya sesi aktif di mesin lain. Akhiri sesi itu dulu.', 'session_id', s.id);
  end if;

  if m.operational_status = 'full' then
    return jsonb_build_object('ok', false, 'code', 'MACHINE_FULL', 'message', 'Tong mesin ini sudah penuh.');
  elsif m.operational_status <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'MACHINE_UNAVAILABLE', 'message', 'Mesin sedang tidak beroperasi.');
  end if;
  if m.last_seen_at is null or m.last_seen_at < now() - interval '2 minutes' then
    return jsonb_build_object('ok', false, 'code', 'MACHINE_OFFLINE', 'message', 'Mesin sedang offline. Coba lagi sebentar.');
  end if;

  if exists (select 1 from public.sessions where machine_id = m.id and session_status in ('pending','active')
             and (origin = 'app' or last_activity_at > now() - interval '60 seconds')) then
    return jsonb_build_object('ok', false, 'code', 'MACHINE_BUSY', 'message', 'Mesin sedang dipakai pengguna lain.');
  end if;

  begin
    insert into public.qr_session_tokens (machine_id, time_window, used_by) values (m.id, p_window, p_user);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'QR_USED', 'message', 'QR ini sudah dipakai. Tunggu QR berikutnya di layar mesin.');
  end;

  insert into public.sessions (user_id, machine_id, origin, session_status)
  values (p_user, m.id, 'app', 'pending') returning * into s;

  select coalesce(nullif(full_name, ''), username, 'Pengguna') into v_name from public.profiles where id = p_user;
  return jsonb_build_object('ok', true, 'resumed', false, 'session_id', s.id,
    'machine', jsonb_build_object('id', m.id, 'code', m.machine_code, 'name', m.machine_name, 'location', m.location),
    'user_name', v_name);
end $$;

-- GET /device/session
create or replace function public.api_device_poll(p_machine_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions%rowtype; v_name text; v_mult numeric;
begin
  update public.machines set last_seen_at = now(), online_status = 'online' where id = p_machine_id;
  perform public.expire_stale_sessions();

  select coalesce(max(multiplier), 1) into v_mult from public.campaigns
  where active_status and now() between start_date and end_date and (machine_id is null or machine_id = p_machine_id);

  select * into s from public.sessions
  where machine_id = p_machine_id and origin = 'app' and session_status in ('pending','active')
  order by started_at desc limit 1;
  if not found then
    return jsonb_build_object('session', null, 'campaign_multiplier', v_mult);
  end if;
  if s.session_status = 'pending' then
    update public.sessions set session_status = 'active', activated_at = now(), last_activity_at = now()
    where id = s.id returning * into s;
  end if;
  select coalesce(nullif(split_part(full_name, ' ', 1), ''), username, 'Pengguna') into v_name
  from public.profiles where id = s.user_id;
  return jsonb_build_object(
    'session', jsonb_build_object('id', s.id, 'user_display_name', v_name, 'status', s.session_status,
      'started_at', s.started_at, 'bottles', s.total_bottles, 'points', s.total_points,
      'max_bottles', 50, 'idle_timeout_s', 60),
    'campaign_multiplier', v_mult);
end $$;

-- Konteks untuk menilai setoran (produk, kampanye, sesi, duplikat)
create or replace function public.api_deposit_context(
  p_machine_id uuid, p_local_id text, p_session_id uuid, p_device_session_id text, p_barcode text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_dup public.deposits%rowtype;
  v_prod public.products%rowtype;
  v_camp public.campaigns%rowtype;
  v_sess public.sessions%rowtype;
begin
  select * into v_dup from public.deposits where machine_id = p_machine_id and local_id = p_local_id;
  if found then
    return jsonb_build_object('duplicate', true, 'deposit', to_jsonb(v_dup));
  end if;

  if p_session_id is not null then
    select * into v_sess from public.sessions where id = p_session_id and machine_id = p_machine_id;
    if not found then
      return jsonb_build_object('duplicate', false, 'error', 'UNKNOWN_SESSION');
    end if;
  end if;

  if p_barcode is not null then
    select * into v_prod from public.products where barcode = p_barcode and active_status;
  end if;
  select * into v_camp from public.campaigns
  where active_status and now() between start_date and end_date and (machine_id is null or machine_id = p_machine_id)
  order by multiplier desc limit 1;

  return jsonb_build_object(
    'duplicate', false,
    'product', case when v_prod.id is null then null else to_jsonb(v_prod) end,
    'campaign', case when v_camp.id is null then null else jsonb_build_object('id', v_camp.id, 'multiplier', v_camp.multiplier) end);
end $$;

-- POST /device/deposits — simpan hasil penilaian server secara atomik
create or replace function public.api_record_deposit(p_machine_id uuid, p jsonb, e jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s public.sessions%rowtype;
  d public.deposits%rowtype;
  v_accepted boolean := (e ->> 'accepted')::boolean;
  v_points integer := (e ->> 'points')::integer;
  v_code text := e ->> 'rejection_code';
  v_reason text := e ->> 'rejection_reason';
  v_status text;
  v_credited boolean := false;
begin
  -- Sesi: dari app (session_id) atau sesi anonim mesin (device_session_id).
  if p ->> 'session_id' is not null then
    select * into s from public.sessions
    where id = (p ->> 'session_id')::uuid and machine_id = p_machine_id for update;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'UNKNOWN_SESSION');
    end if;
    if s.session_status = 'expired' then
      return jsonb_build_object('ok', false, 'code', 'SESSION_EXPIRED');
    end if;
    if s.session_status = 'ended' and s.ended_at < now() - interval '24 hours' then
      return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED');
    end if;
  else
    insert into public.sessions (machine_id, origin, device_session_id, session_status, activated_at)
    values (p_machine_id, 'anonymous', p ->> 'device_session_id', 'active', now())
    on conflict (machine_id, device_session_id) do nothing;
    select * into s from public.sessions
    where machine_id = p_machine_id and device_session_id = p ->> 'device_session_id' for update;
  end if;

  -- Batas 50 botol per sesi (dicek ulang di bawah kunci baris sesi).
  if v_accepted and s.total_bottles >= 50 then
    v_accepted := false; v_points := 0; v_code := 'SESSION_LIMIT';
    v_reason := 'Batas 50 botol per sesi tercapai.';
  end if;

  v_status := case when not v_accepted then 'rejected'
                   when s.user_id is null then 'pending'
                   else 'pending' end;

  insert into public.deposits (
    local_id, session_id, user_id, machine_id, barcode, product_id, material, volume_ml, weight_g,
    weight_used_g, diameter_mm, barcode_read, barcode_factor, campaign_id, campaign_multiplier,
    metal_detected, accepted, rejection_code, rejection_reason, points, status, flagged, flag_reason, measured_at)
  values (
    p ->> 'local_id', s.id, s.user_id, p_machine_id, nullif(p ->> 'barcode', ''),
    nullif(e ->> 'product_id', '')::uuid, e ->> 'material', nullif(e ->> 'volume_ml', '')::integer,
    nullif(p ->> 'weight_g', '')::numeric, nullif(e ->> 'weight_used_g', '')::numeric,
    nullif(p ->> 'diameter_mm', '')::numeric, coalesce((p ->> 'barcode_read')::boolean, false),
    coalesce((e ->> 'barcode_factor')::numeric, 0), nullif(e ->> 'campaign_id', '')::uuid,
    coalesce((e ->> 'campaign_multiplier')::numeric, 1), coalesce((p ->> 'metal_detected')::boolean, false),
    v_accepted, case when v_accepted then null else v_code end, case when v_accepted then null else v_reason end,
    case when v_accepted then v_points else 0 end, v_status,
    coalesce((e ->> 'flagged')::boolean, false), e ->> 'flag_reason',
    coalesce(nullif(p ->> 'measured_at', '')::timestamptz, now()))
  on conflict (machine_id, local_id) do nothing
  returning * into d;

  if d.id is null then
    -- Pengiriman ulang (balapan): kembalikan hasil yang sudah ada.
    select * into d from public.deposits where machine_id = p_machine_id and local_id = p ->> 'local_id';
    return jsonb_build_object('ok', true, 'duplicate', true, 'deposit', to_jsonb(d));
  end if;

  update public.sessions set
    total_bottles  = total_bottles + case when v_accepted then 1 else 0 end,
    total_rejected = total_rejected + case when v_accepted then 0 else 1 end,
    total_weight   = total_weight + case when v_accepted then coalesce(d.weight_g, 0) else 0 end,
    total_volume   = total_volume + case when v_accepted then coalesce(d.volume_ml, 0) else 0 end,
    total_points   = total_points + d.points,
    last_activity_at = now()
  where id = s.id;
  update public.machines set last_seen_at = now(), online_status = 'online' where id = p_machine_id;

  if v_accepted and s.user_id is not null then
    v_credited := public._credit_deposit(d.id, 'deposit');
    select * into d from public.deposits where id = d.id;
  end if;

  return jsonb_build_object('ok', true, 'duplicate', false, 'credited', v_credited, 'deposit', to_jsonb(d));
end $$;

-- POST /device/session/end
create or replace function public.api_device_end_session(
  p_machine_id uuid, p_session_id uuid, p_device_session_id text, p_reason text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions%rowtype;
begin
  update public.sessions set session_status = 'ended', ended_at = now(),
    end_reason = coalesce(left(p_reason, 40), 'device_end')
  where machine_id = p_machine_id and session_status in ('pending','active')
    and ((p_session_id is not null and id = p_session_id)
      or (p_device_session_id is not null and device_session_id = p_device_session_id))
  returning * into s;
  update public.machines set last_seen_at = now(), online_status = 'online' where id = p_machine_id;
  if not found then
    return jsonb_build_object('ok', true, 'already_closed', true);
  end if;
  return jsonb_build_object('ok', true, 'session', to_jsonb(s));
end $$;

-- POST /device/heartbeat — kapasitas: penuh >= 95 %, normal lagi < 90 %
create or replace function public.api_device_heartbeat(
  p_machine_id uuid, p_fill numeric, p_firmware text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.machines%rowtype;
begin
  update public.machines set
    last_seen_at = now(), online_status = 'online',
    fill_percentage = least(greatest(coalesce(p_fill, fill_percentage), 0), 100),
    firmware_version = coalesce(left(p_firmware, 32), firmware_version),
    operational_status = case
      when operational_status in ('maintenance','inactive') then operational_status
      when coalesce(p_fill, fill_percentage) >= 95 then 'full'
      when coalesce(p_fill, fill_percentage) < 90 then 'active'
      else operational_status end
  where id = p_machine_id returning * into m;
  return jsonb_build_object('ok', true, 'operational_status', m.operational_status, 'fill_percentage', m.fill_percentage);
end $$;

-- POST /app/sessions/end — pengguna mengakhiri sesinya sendiri
create or replace function public.api_app_end_session(p_user uuid, p_session_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions%rowtype;
begin
  update public.sessions set session_status = 'ended', ended_at = now(), end_reason = 'user_end'
  where id = p_session_id and user_id = p_user and session_status in ('pending','active')
  returning * into s;
  if not found then
    select * into s from public.sessions where id = p_session_id and user_id = p_user;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Sesi tidak ditemukan.');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'session', to_jsonb(s));
end $$;

-- POST /app/claims — klaim sesi tanpa aplikasi (QR klaim sudah diverifikasi HMAC-nya)
create or replace function public.api_claim_session(
  p_user uuid, p_machine_code text, p_device_session_id text, p_token_hash text, p_expires_at timestamptz
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.machines%rowtype;
  s public.sessions%rowtype;
  r record;
  v_points integer := 0;
  v_bottles integer := 0;
  v_pending_sync boolean;
begin
  select * into m from public.machines where machine_code = p_machine_code;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'UNKNOWN_MACHINE', 'message', 'Mesin tidak terdaftar.');
  end if;
  if p_expires_at < now() then
    return jsonb_build_object('ok', false, 'code', 'CLAIM_EXPIRED', 'message', 'QR klaim sudah kedaluwarsa (berlaku 2 menit).');
  end if;

  begin
    insert into public.claims (claim_token_hash, machine_id, device_session_id, claimed_by, expires_at)
    values (p_token_hash, m.id, p_device_session_id, p_user, p_expires_at);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_CLAIMED', 'message', 'QR klaim ini sudah pernah diklaim.');
  end;

  -- Sesi anonim mungkin belum ada di server bila mesin sempat offline:
  -- buat sekarang, setoran yang menyusul otomatis masuk ke pengguna ini.
  insert into public.sessions (machine_id, origin, device_session_id, session_status, activated_at)
  values (m.id, 'anonymous', p_device_session_id, 'active', now())
  on conflict (machine_id, device_session_id) do nothing;
  select * into s from public.sessions
  where machine_id = m.id and device_session_id = p_device_session_id for update;

  if s.origin <> 'anonymous' or (s.user_id is not null and s.user_id <> p_user) then
    update public.claims set status = 'rejected' where claim_token_hash = p_token_hash;
    return jsonb_build_object('ok', false, 'code', 'ALREADY_CLAIMED', 'message', 'Sesi ini sudah diklaim akun lain.');
  end if;

  update public.sessions set user_id = p_user where id = s.id;
  update public.claims set session_id = s.id where claim_token_hash = p_token_hash;
  update public.deposits set user_id = p_user where session_id = s.id and user_id is null and status = 'pending';

  for r in select id, points from public.deposits where session_id = s.id and accepted and status = 'pending' loop
    if public._credit_deposit(r.id, 'claim') then
      v_points := v_points + r.points; v_bottles := v_bottles + 1;
    end if;
  end loop;

  v_pending_sync := (v_bottles = 0);
  return jsonb_build_object('ok', true, 'session_id', s.id, 'points', v_points, 'bottles', v_bottles,
    'awaiting_sync', v_pending_sync,
    'machine', jsonb_build_object('code', m.machine_code, 'name', m.machine_name));
end $$;

-- Setoran yang tiba SETELAH klaim (mesin sempat offline) tetap dikreditkan:
-- api_record_deposit membaca sessions.user_id yang sudah diisi klaim.

-- ---------------------------------------------------------------------------
-- 11. Fungsi admin (dipanggil langsung dari aplikasi; dicek is_admin())
-- ---------------------------------------------------------------------------
create or replace function public.admin_adjust_points(p_user uuid, p_delta integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ref uuid := gen_random_uuid(); v_balance integer;
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  if p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'jumlah poin tidak valid';
  end if;
  if char_length(coalesce(trim(p_reason), '')) < 10 then
    raise exception 'alasan wajib diisi (minimal 10 karakter)';
  end if;
  v_balance := public._ledger_apply(p_user, 'admin_adjustment', v_ref, p_delta, p_reason, auth.uid());
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, points_change, reason)
  values (auth.uid(), 'adjust_points', 'point_ledger', v_ref, p_user, p_delta, p_reason);
  return jsonb_build_object('ok', true, 'balance_after', v_balance);
end $$;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'machines', (select count(*) from public.machines),
    'machines_online', (select count(*) from public.machines where last_seen_at > now() - interval '2 minutes'),
    'machines_full', (select count(*) from public.machines where operational_status = 'full'),
    'deposits_today', (select count(*) from public.deposits where created_at >= date_trunc('day', now())),
    'deposits_total', (select count(*) from public.deposits where accepted),
    'points_circulating', (select coalesce(sum(balance), 0) from public.wallets),
    'points_issued', (select coalesce(sum(total_earned), 0) from public.wallets),
    'flagged', (select count(*) from public.deposits where flagged));
end $$;

create or replace function public.api_is_admin(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = p_user);
$$;

create or replace function public.api_admin_create_machine(
  p_admin uuid, p_code text, p_name text, p_location text, p_lat double precision, p_lng double precision, p_secret text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.machines%rowtype;
begin
  insert into public.machines (machine_code, machine_name, location, latitude, longitude)
  values (p_code, p_name, coalesce(p_location, ''), p_lat, p_lng) returning * into m;
  insert into public.machine_secrets (machine_id, secret_hex) values (m.id, p_secret);
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, reason, details)
  values (p_admin, 'create_machine', 'machines', m.id, 'pendaftaran mesin baru', jsonb_build_object('machine_code', p_code));
  return jsonb_build_object('ok', true, 'machine', to_jsonb(m));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'code', 'DUPLICATE', 'message', 'ID mesin sudah terdaftar.');
end $$;

create or replace function public.api_admin_rotate_secret(p_admin uuid, p_machine_id uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.machine_secrets set secret_hex = p_secret, rotated_at = now() where machine_id = p_machine_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Mesin tidak ditemukan.');
  end if;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, reason)
  values (p_admin, 'rotate_secret', 'machines', p_machine_id, 'ganti secret HMAC mesin');
  return jsonb_build_object('ok', true, 'machine_id', p_machine_id);
end $$;

-- Audit otomatis perubahan kampanye & produk oleh admin
create or replace function public.tg_audit_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, reason, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(new.id, old.id), 'perubahan lewat dasbor admin',
    jsonb_build_object('old', case when tg_op <> 'INSERT' then to_jsonb(old) end,
                       'new', case when tg_op <> 'DELETE' then to_jsonb(new) end));
  return coalesce(new, old);
end $$;
create trigger campaigns_audit after insert or update or delete on public.campaigns
  for each row execute function public.tg_audit_admin_change();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function public.tg_audit_admin_change();
create trigger machines_audit after update on public.machines
  for each row when (old.machine_name is distinct from new.machine_name
    or old.location is distinct from new.location
    or old.latitude is distinct from new.latitude or old.longitude is distinct from new.longitude
    or (old.operational_status in ('maintenance','inactive')) <> (new.operational_status in ('maintenance','inactive')))
  execute function public.tg_audit_admin_change();

-- ---------------------------------------------------------------------------
-- 12. Tampilan peta mesin (status online dihitung dari detak terakhir)
-- ---------------------------------------------------------------------------
create view public.machine_map with (security_invoker = true) as
  select id, machine_code, machine_name, location, latitude, longitude, fill_percentage,
         operational_status, firmware_version, last_seen_at,
         (last_seen_at is not null and last_seen_at > now() - interval '2 minutes') as is_online
  from public.machines
  where latitude is not null and longitude is not null and operational_status <> 'inactive';

-- ---------------------------------------------------------------------------
-- 13. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.admin_users       enable row level security;
alter table public.machines          enable row level security;
alter table public.machine_secrets   enable row level security;
alter table public.qr_session_tokens enable row level security;
alter table public.campaigns         enable row level security;
alter table public.products          enable row level security;
alter table public.sessions          enable row level security;
alter table public.deposits          enable row level security;
alter table public.claims            enable row level security;
alter table public.wallets           enable row level security;
alter table public.point_ledger      enable row level security;
alter table public.admin_audit_log   enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy admin_users_select on public.admin_users for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy machines_select on public.machines for select to authenticated using (true);
create policy machines_admin_update on public.machines for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy campaigns_select on public.campaigns for select to authenticated using (true);
create policy campaigns_admin_ins on public.campaigns for insert to authenticated with check (public.is_admin());
create policy campaigns_admin_upd on public.campaigns for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy products_select on public.products for select to authenticated using (true);
create policy products_admin_ins on public.products for insert to authenticated with check (public.is_admin());
create policy products_admin_upd on public.products for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy sessions_select on public.sessions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy deposits_select on public.deposits for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy claims_select on public.claims for select to authenticated
  using (claimed_by = auth.uid() or public.is_admin());
create policy wallets_select on public.wallets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy ledger_select on public.point_ledger for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy audit_select on public.admin_audit_log for select to authenticated
  using (public.is_admin());

-- Hak kolom: pengguna hanya boleh mengubah kolom profil yang aman.
revoke insert, update, delete on all tables in schema public from anon, authenticated;
revoke select on all tables in schema public from anon;
grant select on all tables in schema public to authenticated;
grant update (full_name, username, avatar_url, notify_push) on public.profiles to authenticated;
grant update (machine_name, location, latitude, longitude, operational_status) on public.machines to authenticated;
grant insert, update on public.campaigns, public.products to authenticated;
revoke select on public.machine_secrets, public.qr_session_tokens from authenticated;

-- Fungsi: hanya yang aman yang bisa dipanggil klien.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_adjust_points(uuid, integer, text) to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on all functions in schema public to service_role;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- 14. Realtime & Storage (jika tersedia — selalu ada di Supabase)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.deposits, public.sessions, public.wallets,
      public.point_ledger, public.machines;
  end if;
end $$;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;
    execute $p$create policy "avatar upload sendiri" on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "avatar ubah sendiri" on storage.objects for update to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "avatar baca" on storage.objects for select using (bucket_id = 'avatars')$p$;
  end if;
end $$;
