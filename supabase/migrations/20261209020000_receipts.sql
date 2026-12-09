-- =============================================================================
-- WasteUp — QR struk (setor tanpa menghubungkan aplikasi ke mesin)
--
-- Alur: pengguna memasukkan botol → mesin memeriksa & menyimpan hasilnya →
-- mesin menampilkan QR struk WU1.R.<kode>.<id_acak>.<botol>.<hmac> → pengguna
-- memindai QR di aplikasi → Edge Function memverifikasi HMAC, menghitung poin
-- dengan points.ts, lalu memanggil api_claim_receipt di bawah ini.
-- Mesin tidak perlu online saat setor; QR hanya bisa diklaim sekali per mesin.
-- =============================================================================

create table public.receipts (
  id           uuid primary key default gen_random_uuid(),
  machine_id   uuid not null references public.machines (id),
  receipt_id   text not null check (receipt_id ~ '^[0-9a-z]{10}$'),
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  claimed_by   uuid references auth.users (id) on delete set null,
  session_id   uuid references public.sessions (id),
  bottles      integer not null default 0,
  rejected     integer not null default 0,
  points       integer not null default 0,
  claimed_at   timestamptz not null default now(),
  unique (machine_id, receipt_id)
);
create index receipts_user_idx on public.receipts (claimed_by, claimed_at desc);

alter table public.receipts enable row level security;
create policy receipts_select_own on public.receipts for select to authenticated
  using (claimed_by = auth.uid() or public.is_admin());

-- Batas wajar per akun untuk menahan penyalahgunaan bila secret mesin bocor.
create or replace function public.api_claim_receipt(
  p_user uuid, p_machine_id uuid, p_receipt_id text, p_token_hash text, p_items jsonb, p_campaign_id uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.machines%rowtype;
  s public.sessions%rowtype;
  d public.deposits%rowtype;
  it jsonb;
  v_rid uuid;
  v_points integer := 0;
  v_bottles integer := 0;
  v_rejected integer := 0;
  v_weight numeric := 0;
  v_volume integer := 0;
  v_out jsonb := '[]'::jsonb;
  v_acc boolean;
begin
  select * into m from public.machines where id = p_machine_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'UNKNOWN_MACHINE', 'message', 'Mesin tidak terdaftar.');
  end if;
  if m.operational_status = 'inactive' then
    return jsonb_build_object('ok', false, 'code', 'MACHINE_UNAVAILABLE', 'message', 'Mesin ini sudah dinonaktifkan.');
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'message', 'Isi struk tidak valid.');
  end if;
  if (select count(*) from public.receipts where claimed_by = p_user and claimed_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'code', 'TOO_MANY_RECEIPTS', 'message', 'Terlalu banyak struk dalam satu jam. Coba lagi nanti.');
  end if;

  begin
    insert into public.receipts (machine_id, receipt_id, token_hash, claimed_by)
    values (m.id, p_receipt_id, p_token_hash, p_user)
    returning id into v_rid;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'RECEIPT_USED', 'message', 'QR struk ini sudah pernah diklaim.');
  end;

  insert into public.sessions (user_id, machine_id, origin, device_session_id, session_status, activated_at, ended_at, end_reason)
  values (p_user, m.id, 'anonymous', 'R' || p_receipt_id, 'ended', now(), now(), 'receipt')
  returning * into s;

  for it in select * from jsonb_array_elements(p_items) loop
    v_acc := coalesce((it ->> 'accepted')::boolean, false);
    insert into public.deposits (
      local_id, session_id, user_id, machine_id, material, volume_ml, weight_g, weight_used_g,
      barcode_read, barcode_factor, campaign_id, campaign_multiplier, metal_detected, accepted,
      rejection_code, rejection_reason, points, status, flagged, flag_reason, measured_at)
    values (
      p_receipt_id || '-' || (it ->> 'idx'), s.id, p_user, m.id, it ->> 'material',
      nullif(it ->> 'volume_ml', '')::integer, nullif(it ->> 'weight_g', '')::numeric, nullif(it ->> 'weight_used_g', '')::numeric,
      coalesce((it ->> 'barcode_read')::boolean, false), coalesce((it ->> 'barcode_factor')::numeric, 0),
      case when v_acc then p_campaign_id end, coalesce((it ->> 'campaign_multiplier')::numeric, 1), false, v_acc,
      case when v_acc then null else it ->> 'rejection_code' end, case when v_acc then null else it ->> 'rejection_reason' end,
      case when v_acc then (it ->> 'points')::integer else 0 end,
      case when v_acc then 'pending' else 'rejected' end,
      coalesce((it ->> 'flagged')::boolean, false), it ->> 'flag_reason', now())
    returning * into d;

    if v_acc and public._credit_deposit(d.id, 'claim') then
      v_points := v_points + d.points; v_bottles := v_bottles + 1;
      v_weight := v_weight + coalesce(d.weight_g, 0); v_volume := v_volume + coalesce(d.volume_ml, 0);
    elsif not v_acc then
      v_rejected := v_rejected + 1;
    end if;
    v_out := v_out || jsonb_build_object('volume_ml', d.volume_ml, 'weight_g', d.weight_g, 'material', d.material,
      'barcode_read', d.barcode_read, 'accepted', d.accepted, 'points', d.points, 'rejection_reason', d.rejection_reason);
  end loop;

  update public.sessions set total_bottles = v_bottles, total_rejected = v_rejected, total_weight = v_weight,
    total_volume = v_volume, total_points = v_points, last_activity_at = now() where id = s.id;
  update public.receipts set session_id = s.id, bottles = v_bottles, rejected = v_rejected, points = v_points where id = v_rid;

  return jsonb_build_object('ok', true, 'receipt_id', p_receipt_id, 'session_id', s.id, 'points', v_points,
    'bottles', v_bottles, 'rejected', v_rejected, 'items', v_out,
    'machine', jsonb_build_object('code', m.machine_code, 'name', m.machine_name, 'location', m.location));
end $$;

revoke all on public.receipts from anon;
revoke insert, update, delete on public.receipts from authenticated;
grant select on public.receipts to authenticated;
grant all on public.receipts to service_role;
revoke execute on function public.api_claim_receipt(uuid, uuid, text, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.api_claim_receipt(uuid, uuid, text, text, jsonb, uuid) to service_role;
