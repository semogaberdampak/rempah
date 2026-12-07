-- ============================================================================
-- BanyuBiru Presensi — initial schema
-- Supabase Postgres. Run with `supabase db push` or the SQL editor.
--
-- Security model:
--   * RLS on every table; clients can only read their own data.
--   * Writes for attendance happen ONLY through SECURITY DEFINER functions
--     that validate geofence + GPS accuracy inside the database.
--   * HRD/OWNER/ADMIN read via RLS; ADMIN writes via server-side service key.
--   * All role changes and attendance events are written to audit_logs.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums -----
create type public.app_role as enum ('KARYAWAN', 'HRD', 'OWNER', 'ADMIN');
create type public.request_status as enum ('PENDING', 'APPROVED', 'REJECTED');
create type public.leave_type as enum ('CUTI', 'IZIN', 'SAKIT');
create type public.allowance_kind as enum ('FIXED', 'PERCENT');

-- ------------------------------------------------------------- functions ----
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- --------------------------------------------------------------- profiles ---
create sequence public.employee_code_seq start 1;

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  employee_code text not null unique
                default 'BB-' || lpad(nextval('public.employee_code_seq')::text, 4, '0'),
  full_name     text not null check (char_length(full_name) between 1 and 120),
  email         text not null,
  role          public.app_role not null default 'KARYAWAN',
  department    text,
  phone         text,
  base_salary   numeric(12, 2) not null default 0 check (base_salary >= 0),
  joined_at     date not null default current_date,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile for every auth user. Role is always KARYAWAN here:
-- only an ADMIN can elevate it afterwards (via server-side service key).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email, is_active)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    -- Only accounts provisioned by the ADMIN server action are active.
    -- Direct Supabase sign-ups (app_metadata cannot be set by clients)
    -- are created inactive and cannot sign in.
    coalesce((new.raw_app_meta_data ->> 'provisioned')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- offices ---
create table public.offices (
  id                uuid primary key default gen_random_uuid(),
  name              text not null unique check (char_length(name) between 1 and 120),
  address           text,
  lat               double precision not null check (lat between -90 and 90),
  lng               double precision not null check (lng between -180 and 180),
  radius_m          integer not null default 100 check (radius_m between 20 and 2000),
  max_accuracy_m    integer not null default 80 check (max_accuracy_m between 10 and 500),
  work_start        time not null default '08:00',
  work_end          time not null default '17:00',
  late_grace_minutes integer not null default 10 check (late_grace_minutes between 0 and 120),
  map_url           text check (map_url is null or map_url ~ '^https://'),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger offices_updated_at
  before update on public.offices
  for each row execute function public.set_updated_at();

insert into public.offices
  (name, address, lat, lng, radius_m, max_accuracy_m, work_start, work_end,
   late_grace_minutes, map_url)
values
  ('BanyuBiru Pusat', 'Ubah alamat & titik lokasi ini dari menu Lokasi (ADMIN).',
   -6.175392, 106.827153, 100, 80, '08:00', '17:00', 10,
   'https://www.google.com/maps/search/?api=1&query=-6.175392,106.827153')
on conflict (name) do nothing;

-- ------------------------------------------------------------- attendance ---
create table public.attendance (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.profiles (id) on delete cascade,
  office_id              uuid references public.offices (id) on delete set null,
  work_date              date not null,
  clock_in_at            timestamptz,
  clock_in_lat           double precision,
  clock_in_lng           double precision,
  clock_in_accuracy_m    double precision,
  clock_in_distance_m    double precision,
  clock_out_at           timestamptz,
  clock_out_lat          double precision,
  clock_out_lng          double precision,
  clock_out_accuracy_m   double precision,
  clock_out_distance_m   double precision,
  late_minutes           integer not null default 0 check (late_minutes >= 0),
  early_leave_minutes    integer not null default 0 check (early_leave_minutes >= 0),
  work_minutes           integer check (work_minutes >= 0),
  note                   text check (note is null or char_length(note) <= 500),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (user_id, work_date)
);

create index attendance_work_date_idx on public.attendance (work_date desc);
create index attendance_user_date_idx on public.attendance (user_id, work_date desc);

create trigger attendance_updated_at
  before update on public.attendance
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------- overtime ---
create table public.overtime_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  work_date    date not null,
  start_at     timestamptz not null,
  end_at       timestamptz not null,
  minutes      integer not null check (minutes between 1 and 720),
  reason       text not null check (char_length(reason) between 3 and 500),
  status       public.request_status not null default 'PENDING',
  reviewed_by  uuid references public.profiles (id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  constraint overtime_time_order check (end_at > start_at),
  constraint overtime_once_per_day unique (user_id, work_date)
);

create index overtime_status_idx on public.overtime_requests (status, work_date desc);

-- ---------------------------------------------------------------- leaves ----
create table public.leave_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        public.leave_type not null default 'CUTI',
  start_date  date not null,
  end_date    date not null,
  days        integer not null check (days between 1 and 366),
  reason      text not null check (char_length(reason) between 3 and 500),
  status      public.request_status not null default 'PENDING',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  constraint leave_date_order check (end_date >= start_date)
);

create index leaves_user_idx on public.leave_requests (user_id, start_date desc);
create index leaves_status_idx on public.leave_requests (status, start_date desc);

-- ------------------------------------------------------------- allowances ---
-- Global salary allowances. Values are managed by HRD/OWNER/ADMIN.
create table public.allowances (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 1 and 80),
  kind        public.allowance_kind not null default 'FIXED',
  amount      numeric(12, 2) not null default 0 check (amount >= 0),
  description text check (description is null or char_length(description) <= 200),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger allowances_updated_at
  before update on public.allowances
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------- promos ---
create table public.promos (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) <= 500),
  image_url   text not null check (image_url ~ '^https://'),
  map_url     text not null check (map_url ~ '^https://'),
  starts_at   timestamptz,
  ends_at     timestamptz,
  is_active   boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint promo_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create trigger promos_updated_at
  before update on public.promos
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------- audit log ----
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);

create or replace function public.audit_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.role is distinct from new.role or old.is_active is distinct from new.is_active then
    insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (
      auth.uid(), 'profile.security_change', 'profiles', new.id::text,
      jsonb_build_object(
        'old_role', old.role, 'new_role', new.role,
        'old_active', old.is_active, 'new_active', new.is_active
      )
    );
  end if;
  return new;
end;
$$;

create trigger profiles_audit
  after update on public.profiles
  for each row execute function public.audit_profile_change();

-- ---------------------------------------------------------------- helpers ---
create or replace function public.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles
  where id = auth.uid() and is_active = true
  limit 1
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select role in ('HRD', 'OWNER', 'ADMIN')
    from public.profiles
    where id = auth.uid() and is_active = true
  ), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select role = 'ADMIN'
    from public.profiles
    where id = auth.uid() and is_active = true
  ), false)
$$;

revoke all on function public.current_role() from public, anon;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.current_role(), public.is_staff(), public.is_admin() to authenticated;

-- ============================================================================
-- Geofenced clock-in / clock-out (server-enforced)
-- ============================================================================
create or replace function public.fn_clock_in(
  p_lat double precision,
  p_lng double precision,
  p_accuracy double precision
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_office   public.offices;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
  v_distance double precision;
  v_late     integer;
  v_row      public.attendance;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid, silakan masuk kembali.' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_accuracy is null
     or p_lat not between -90 and 90
     or p_lng not between -180 and 180
     or p_accuracy < 0 then
    raise exception 'Data lokasi tidak valid.' using errcode = '22023';
  end if;

  select * into v_office
  from public.offices
  where is_active = true
  order by created_at asc
  limit 1;

  if v_office.id is null then
    raise exception 'Lokasi kantor belum diatur oleh admin.' using errcode = 'P0002';
  end if;

  if p_accuracy > v_office.max_accuracy_m then
    raise exception 'Akurasi GPS terlalu rendah (% m, maksimal % m). Cari area terbuka lalu coba lagi.',
      round(p_accuracy), v_office.max_accuracy_m using errcode = '22023';
  end if;

  v_distance := 6371000 * 2 * asin(sqrt(
      power(sin(radians(v_office.lat - p_lat) / 2), 2)
    + cos(radians(v_office.lat)) * cos(radians(p_lat))
      * power(sin(radians(v_office.lng - p_lng) / 2), 2)
  ));

  if v_distance > v_office.radius_m then
    raise exception 'Anda berada % m dari kantor (radius maksimal % m).',
      round(v_distance), v_office.radius_m using errcode = '22023';
  end if;

  if exists (
    select 1 from public.attendance
    where user_id = v_uid and work_date = v_today
  ) then
    raise exception 'Presensi masuk sudah tercatat hari ini.' using errcode = '23505';
  end if;

  v_late := greatest(0, floor(extract(epoch from (
      (now() at time zone 'Asia/Jakarta')::time
      - v_office.work_start
      - make_interval(mins => v_office.late_grace_minutes)
    )) / 60))::int;

  insert into public.attendance (
    user_id, office_id, work_date, clock_in_at,
    clock_in_lat, clock_in_lng, clock_in_accuracy_m, clock_in_distance_m, late_minutes
  ) values (
    v_uid, v_office.id, v_today, now(),
    p_lat, p_lng, p_accuracy, v_distance, v_late
  )
  returning * into v_row;

  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
  values (v_uid, 'attendance.clock_in', 'attendance', v_row.id::text,
    jsonb_build_object('work_date', v_today, 'distance_m', round(v_distance), 'late_minutes', v_late));

  return to_jsonb(v_row);
exception
  when unique_violation then
    raise exception 'Presensi masuk sudah tercatat hari ini.' using errcode = '23505';
end;
$$;

create or replace function public.fn_clock_out(
  p_lat double precision,
  p_lng double precision,
  p_accuracy double precision
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_office   public.offices;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
  v_distance double precision;
  v_early    integer;
  v_row      public.attendance;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid, silakan masuk kembali.' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_accuracy is null
     or p_lat not between -90 and 90
     or p_lng not between -180 and 180
     or p_accuracy < 0 then
    raise exception 'Data lokasi tidak valid.' using errcode = '22023';
  end if;

  select * into v_office
  from public.offices
  where is_active = true
  order by created_at asc
  limit 1;

  if v_office.id is null then
    raise exception 'Lokasi kantor belum diatur oleh admin.' using errcode = 'P0002';
  end if;

  select * into v_row
  from public.attendance
  where user_id = v_uid and work_date = v_today
  for update;

  if v_row.id is null or v_row.clock_in_at is null then
    raise exception 'Belum ada presensi masuk hari ini.' using errcode = 'P0002';
  end if;
  if v_row.clock_out_at is not null then
    raise exception 'Presensi pulang sudah tercatat hari ini.' using errcode = '23505';
  end if;

  if p_accuracy > v_office.max_accuracy_m then
    raise exception 'Akurasi GPS terlalu rendah (% m, maksimal % m). Cari area terbuka lalu coba lagi.',
      round(p_accuracy), v_office.max_accuracy_m using errcode = '22023';
  end if;

  v_distance := 6371000 * 2 * asin(sqrt(
      power(sin(radians(v_office.lat - p_lat) / 2), 2)
    + cos(radians(v_office.lat)) * cos(radians(p_lat))
      * power(sin(radians(v_office.lng - p_lng) / 2), 2)
  ));

  if v_distance > v_office.radius_m then
    raise exception 'Anda berada % m dari kantor (radius maksimal % m).',
      round(v_distance), v_office.radius_m using errcode = '22023';
  end if;

  v_early := greatest(0, floor(extract(epoch from (
      v_office.work_end - (now() at time zone 'Asia/Jakarta')::time
    )) / 60))::int;

  update public.attendance
  set clock_out_at = now(),
      clock_out_lat = p_lat,
      clock_out_lng = p_lng,
      clock_out_accuracy_m = p_accuracy,
      clock_out_distance_m = v_distance,
      work_minutes = greatest(0, floor(extract(epoch from (now() - clock_in_at)) / 60))::int,
      early_leave_minutes = v_early
  where id = v_row.id
  returning * into v_row;

  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
  values (v_uid, 'attendance.clock_out', 'attendance', v_row.id::text,
    jsonb_build_object('work_date', v_today, 'distance_m', round(v_distance), 'early_leave_minutes', v_early));

  return to_jsonb(v_row);
end;
$$;

-- ------------------------------------------------------- approval helpers ---
create or replace function public.fn_review_overtime(
  p_id uuid,
  p_status public.request_status
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.overtime_requests;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang.' using errcode = '42501';
  end if;
  if p_status not in ('APPROVED', 'REJECTED') then
    raise exception 'Status tidak valid.' using errcode = '22023';
  end if;

  update public.overtime_requests
  set status = p_status, reviewed_by = v_uid, reviewed_at = now()
  where id = p_id and status = 'PENDING'
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses.' using errcode = 'P0002';
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
  values (v_uid, 'overtime.review', 'overtime_requests', v_row.id::text,
    jsonb_build_object('status', p_status, 'user_id', v_row.user_id));

  return to_jsonb(v_row);
end;
$$;

create or replace function public.fn_review_leave(
  p_id uuid,
  p_status public.request_status
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.leave_requests;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang.' using errcode = '42501';
  end if;
  if p_status not in ('APPROVED', 'REJECTED') then
    raise exception 'Status tidak valid.' using errcode = '22023';
  end if;

  update public.leave_requests
  set status = p_status, reviewed_by = v_uid, reviewed_at = now()
  where id = p_id and status = 'PENDING'
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Pengajuan tidak ditemukan atau sudah diproses.' using errcode = 'P0002';
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
  values (v_uid, 'leave.review', 'leave_requests', v_row.id::text,
    jsonb_build_object('status', p_status, 'user_id', v_row.user_id));

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.fn_clock_in(double precision, double precision, double precision) from public, anon;
revoke all on function public.fn_clock_out(double precision, double precision, double precision) from public, anon;
revoke all on function public.fn_review_overtime(uuid, public.request_status) from public, anon;
revoke all on function public.fn_review_leave(uuid, public.request_status) from public, anon;
grant execute on function public.fn_clock_in(double precision, double precision, double precision) to authenticated;
grant execute on function public.fn_clock_out(double precision, double precision, double precision) to authenticated;
grant execute on function public.fn_review_overtime(uuid, public.request_status) to authenticated;
grant execute on function public.fn_review_leave(uuid, public.request_status) to authenticated;

-- ============================================================================
-- Row level security
-- ============================================================================
alter table public.profiles          enable row level security;
alter table public.offices           enable row level security;
alter table public.attendance        enable row level security;
alter table public.overtime_requests enable row level security;
alter table public.leave_requests    enable row level security;
alter table public.allowances        enable row level security;
alter table public.promos            enable row level security;
alter table public.audit_logs        enable row level security;

-- No client writes by default; only read policies plus the narrow inserts
-- below. Staff writes go through service-role server actions or RPCs.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.offices, public.attendance,
  public.overtime_requests, public.leave_requests, public.allowances,
  public.promos, public.audit_logs to authenticated;
grant select on public.promos to anon;
grant insert on public.overtime_requests, public.leave_requests to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_staff on public.profiles
  for select to authenticated using (public.is_staff());

create policy offices_select_auth on public.offices
  for select to authenticated using (true);

create policy attendance_select_own on public.attendance
  for select to authenticated using (user_id = auth.uid());
create policy attendance_select_staff on public.attendance
  for select to authenticated using (public.is_staff());

create policy overtime_select_own on public.overtime_requests
  for select to authenticated using (user_id = auth.uid());
create policy overtime_select_staff on public.overtime_requests
  for select to authenticated using (public.is_staff());
create policy overtime_insert_own on public.overtime_requests
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'PENDING' and reviewed_by is null);

create policy leave_select_own on public.leave_requests
  for select to authenticated using (user_id = auth.uid());
create policy leave_select_staff on public.leave_requests
  for select to authenticated using (public.is_staff());
create policy leave_insert_own on public.leave_requests
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'PENDING' and reviewed_by is null);

create policy allowances_select_staff on public.allowances
  for select to authenticated using (public.is_staff());

create policy promos_public_active on public.promos
  for select to anon, authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
  );
create policy promos_select_staff on public.promos
  for select to authenticated using (public.is_staff());

create policy audit_select_admin on public.audit_logs
  for select to authenticated using (public.is_admin());

-- Public, non-sensitive office info for the login screen (map placeholder).
create view public.public_offices as
  select id, name, address, map_url
  from public.offices
  where is_active = true
  order by created_at asc
  limit 1;

revoke all on public.public_offices from public, anon, authenticated;
grant select on public.public_offices to anon, authenticated;
