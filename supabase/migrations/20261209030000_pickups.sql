-- WasteUp — Waste Pickup (penjemputan sampah daur ulang ke alamat pengguna).
-- Prinsip:
--   * Pengguna hanya bisa MENGAJUKAN dan MEMBATALKAN (selama belum ditugaskan) lewat fungsi server.
--     Status lain hanya diubah administrator/petugas lewat fungsi admin_* (dicek is_admin()).
--   * Tidak ada pelacakan GPS: estimasi 1–3 hari kerja, petugas menghubungi pengguna sebelum datang.
--   * Berat dari pengguna hanya perkiraan; berat final = hasil timbang petugas (verified_weight_kg).
--   * READY = serah terima fisik sudah diverifikasi. READY TIDAK menambah poin: poin baru diberikan
--     setelah penyortiran & penilaian di fasilitas (belum ada di versi ini; admin memakai penyesuaian poin beralasan).

create sequence public.pickup_code_seq;

create table public.pickup_requests (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,
  user_id            uuid not null references auth.users (id) on delete cascade,
  category           text not null check (category in ('plastic_bottle','paper')),
  est_weight_kg      numeric(5,1) not null check (est_weight_kg between 1 and 100),
  address            text not null check (char_length(address) between 10 and 200),
  address_note       text check (char_length(address_note) <= 120),
  phone              text not null check (phone ~ '^08[0-9]{8,11}$'),
  time_slot          text not null check (time_slot in ('morning','afternoon')),
  status             text not null default 'waiting' check (status in ('waiting','assigned','ready','cancelled')),
  officer_name       text check (char_length(officer_name) <= 60),
  verified_weight_kg numeric(6,2) check (verified_weight_kg is null or verified_weight_kg > 0),
  verified_category  text check (verified_category in ('plastic_bottle','paper')),
  officer_note       text check (char_length(officer_note) <= 300),
  cancel_reason      text check (char_length(cancel_reason) <= 300),
  cancelled_by       text check (cancelled_by in ('user','admin')),
  assigned_at        timestamptz,
  picked_up_at       timestamptz,
  cancelled_at       timestamptz,
  processed_by       uuid references auth.users (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index pickup_requests_user_idx on public.pickup_requests (user_id, created_at desc);
create index pickup_requests_status_idx on public.pickup_requests (status, created_at);

-- ---------------------------------------------------------------------------
-- Pengguna: ajukan & batalkan
-- ---------------------------------------------------------------------------
create or replace function public.create_pickup_request(p_category text, p_est_weight_kg numeric, p_address text,
  p_phone text, p_time_slot text, p_address_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := regexp_replace(trim(coalesce(p_phone, '')), '[\s-]', '', 'g');
  v_addr text := trim(coalesce(p_address, ''));
  v_note text := nullif(trim(coalesce(p_address_note, '')), '');
  v_w numeric := round(coalesce(p_est_weight_kg, 0), 1);
  v_id uuid := gen_random_uuid();
  v_code text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'message', 'Silakan masuk dulu.');
  end if;
  if p_category is null or p_category not in ('plastic_bottle','paper') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_CATEGORY', 'message', 'Pilih kategori sampah.');
  end if;
  if v_w < 1 or v_w > 100 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_WEIGHT', 'message', 'Perkiraan berat harus 1–100 kg.');
  end if;
  if char_length(v_addr) < 10 or char_length(v_addr) > 200 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ADDRESS', 'message', 'Tulis alamat lengkap (minimal 10 karakter).');
  end if;
  if v_note is not null and char_length(v_note) > 120 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ADDRESS', 'message', 'Patokan alamat maksimal 120 karakter.');
  end if;
  if v_phone ~ '^\+62' then v_phone := '0' || substr(v_phone, 4); end if;
  if v_phone ~ '^62' then v_phone := '0' || substr(v_phone, 3); end if;
  if v_phone !~ '^08[0-9]{8,11}$' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_PHONE', 'message', 'Nomor HP tidak valid. Contoh: 081234567890.');
  end if;
  if p_time_slot is null or p_time_slot not in ('morning','afternoon') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_SLOT', 'message', 'Pilih waktu penjemputan.');
  end if;
  -- Kunci per pengguna agar dua pengajuan bersamaan tidak melewati batas.
  perform pg_advisory_xact_lock(hashtext('pickup:' || v_uid::text));
  if (select count(*) from public.pickup_requests where user_id = v_uid and status in ('waiting','assigned')) >= 2 then
    return jsonb_build_object('ok', false, 'code', 'TOO_MANY_ACTIVE', 'message', 'Masih ada 2 penjemputan yang belum selesai. Tunggu sampai dijemput dulu.');
  end if;
  v_code := 'WP-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || lpad(nextval('public.pickup_code_seq')::text, 4, '0');
  insert into public.pickup_requests (id, code, user_id, category, est_weight_kg, address, address_note, phone, time_slot)
  values (v_id, v_code, v_uid, p_category, v_w, v_addr, v_note, v_phone, p_time_slot);
  return jsonb_build_object('ok', true, 'pickup_id', v_id, 'code', v_code, 'status', 'waiting');
end $$;

create or replace function public.cancel_pickup_request(p_id uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.pickup_requests%rowtype;
begin
  select * into x from public.pickup_requests where id = p_id and user_id = auth.uid() for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penjemputan tidak ditemukan.');
  end if;
  if x.status <> 'waiting' then
    return jsonb_build_object('ok', false, 'code', 'CANNOT_CANCEL', 'message',
      case when x.status = 'assigned' then 'Petugas sudah ditugaskan. Hubungi bantuan untuk membatalkan.' else 'Penjemputan ini tidak bisa dibatalkan lagi.' end);
  end if;
  update public.pickup_requests set status = 'cancelled', cancelled_by = 'user', cancelled_at = now(), updated_at = now(),
    cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 300), '')
  where id = p_id;
  return jsonb_build_object('ok', true, 'status', 'cancelled');
end $$;

-- ---------------------------------------------------------------------------
-- Admin / petugas: tugaskan, verifikasi (READY), batalkan
-- ---------------------------------------------------------------------------
create or replace function public.admin_assign_pickup(p_id uuid, p_officer text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.pickup_requests%rowtype; v_off text := trim(coalesce(p_officer, ''));
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  if char_length(v_off) < 3 or char_length(v_off) > 60 then
    return jsonb_build_object('ok', false, 'code', 'OFFICER_REQUIRED', 'message', 'Nama petugas wajib diisi (3–60 karakter).');
  end if;
  select * into x from public.pickup_requests where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penjemputan tidak ditemukan.');
  end if;
  if x.status not in ('waiting','assigned') then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_PROCESSED', 'message', 'Penjemputan ini sudah selesai atau dibatalkan.');
  end if;
  update public.pickup_requests set status = 'assigned', officer_name = v_off, assigned_at = coalesce(assigned_at, now()),
    processed_by = auth.uid(), updated_at = now()
  where id = p_id;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, reason, details)
  values (auth.uid(), 'assign_pickup', 'pickup_requests', p_id, x.user_id, 'petugas: ' || v_off, jsonb_build_object('code', x.code));
  return jsonb_build_object('ok', true, 'status', 'assigned');
end $$;

create or replace function public.admin_complete_pickup(p_id uuid, p_weight_kg numeric, p_category text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.pickup_requests%rowtype; v_w numeric := round(coalesce(p_weight_kg, 0), 2);
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  if v_w <= 0 or v_w > 500 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_WEIGHT', 'message', 'Berat hasil timbang harus 0,01–500 kg.');
  end if;
  if p_category is null or p_category not in ('plastic_bottle','paper') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_CATEGORY', 'message', 'Pilih kategori hasil verifikasi.');
  end if;
  select * into x from public.pickup_requests where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penjemputan tidak ditemukan.');
  end if;
  if x.status <> 'assigned' then
    return jsonb_build_object('ok', false, 'code', 'NOT_ASSIGNED', 'message',
      case when x.status = 'waiting' then 'Tugaskan petugas dulu sebelum verifikasi.' else 'Penjemputan ini sudah selesai atau dibatalkan.' end);
  end if;
  update public.pickup_requests set status = 'ready', verified_weight_kg = v_w, verified_category = p_category,
    officer_note = nullif(left(trim(coalesce(p_note, '')), 300), ''), picked_up_at = now(), processed_by = auth.uid(), updated_at = now()
  where id = p_id;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, reason, details)
  values (auth.uid(), 'complete_pickup', 'pickup_requests', p_id, x.user_id, 'verifikasi lapangan',
    jsonb_build_object('code', x.code, 'est_kg', x.est_weight_kg, 'verified_kg', v_w, 'category', p_category));
  return jsonb_build_object('ok', true, 'status', 'ready', 'verified_weight_kg', v_w);
end $$;

create or replace function public.admin_cancel_pickup(p_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.pickup_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'hanya administrator' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_reason), '')) < 10 then
    return jsonb_build_object('ok', false, 'code', 'REASON_REQUIRED', 'message', 'Alasan wajib diisi (minimal 10 karakter).');
  end if;
  select * into x from public.pickup_requests where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Penjemputan tidak ditemukan.');
  end if;
  if x.status not in ('waiting','assigned') then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_PROCESSED', 'message', 'Penjemputan ini sudah selesai atau dibatalkan.');
  end if;
  update public.pickup_requests set status = 'cancelled', cancelled_by = 'admin', cancelled_at = now(),
    cancel_reason = left(trim(p_reason), 300), processed_by = auth.uid(), updated_at = now()
  where id = p_id;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, target_user, reason, details)
  values (auth.uid(), 'cancel_pickup', 'pickup_requests', p_id, x.user_id, trim(p_reason), jsonb_build_object('code', x.code));
  return jsonb_build_object('ok', true, 'status', 'cancelled');
end $$;

-- ---------------------------------------------------------------------------
-- RLS & hak akses: baca milik sendiri (admin: semua); tulis hanya lewat fungsi di atas.
-- ---------------------------------------------------------------------------
alter table public.pickup_requests enable row level security;
create policy pickup_requests_select on public.pickup_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.pickup_requests from anon, authenticated;
grant select on public.pickup_requests to authenticated;
grant all on public.pickup_requests to service_role;
revoke all on sequence public.pickup_code_seq from anon, authenticated;

revoke execute on function public.create_pickup_request(text, numeric, text, text, text, text) from public, anon;
revoke execute on function public.cancel_pickup_request(uuid, text) from public, anon;
revoke execute on function public.admin_assign_pickup(uuid, text) from public, anon;
revoke execute on function public.admin_complete_pickup(uuid, numeric, text, text) from public, anon;
revoke execute on function public.admin_cancel_pickup(uuid, text) from public, anon;
grant execute on function public.create_pickup_request(text, numeric, text, text, text, text), public.cancel_pickup_request(uuid, text),
  public.admin_assign_pickup(uuid, text), public.admin_complete_pickup(uuid, numeric, text, text),
  public.admin_cancel_pickup(uuid, text) to authenticated, service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pickup_requests;
  end if;
end $$;
