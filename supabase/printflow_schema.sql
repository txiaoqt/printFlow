-- PrintFlow Supabase schema
-- Run this file in the Supabase SQL editor.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  address text,
  contact_number text,
  email text,
  is_active boolean not null default true,
  is_default boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  contact_number text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.admin_accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  profile_id uuid unique references public.profiles(id) on delete set null,
  username text not null unique,
  email text not null unique,
  display_name text not null,
  is_active boolean not null default true,
  last_login_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.print_option_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.print_option_values (
  id uuid primary key default gen_random_uuid(),
  group_code text not null references public.print_option_groups(code) on delete cascade,
  code text not null,
  label text not null,
  description text,
  pricing jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint print_option_values_group_code_code_key unique (group_code, code)
);

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  instructions text,
  is_online boolean not null default false,
  is_active boolean not null default true,
  is_default boolean not null default false,
  account_name text,
  account_number text,
  qr_payload text,
  details jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.order_status_catalog (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  description text,
  is_terminal boolean not null default false,
  sort_order integer not null default 0,
  visible_to_customer boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.print_orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id),
  profile_id uuid references public.profiles(id) on delete set null,
  guest_device_id text,
  reference_number text not null unique,
  queue_number integer not null,
  user_type_code text not null check (user_type_code in ('registered', 'guest')),
  customer_name text not null,
  customer_email text,
  customer_contact text not null,
  submission_type_code text not null check (submission_type_code in ('file', 'image', 'link', 'note')),
  submission_label text,
  submission_link text,
  submission_note text,
  submission_files jsonb not null default '[]'::jsonb,
  page_count integer not null default 1 check (page_count > 0),
  copies integer not null default 1 check (copies > 0),
  paper_size_code text not null,
  paper_size_label text not null,
  color_mode_code text not null,
  color_mode_label text not null,
  print_side_code text not null,
  print_side_label text not null,
  orientation_code text not null,
  orientation_label text not null,
  finishing_code text not null,
  finishing_label text not null,
  page_range text not null default 'All',
  pages_per_sheet integer not null default 1,
  notes text,
  estimated_total numeric(12,2) not null default 0,
  pricing_breakdown jsonb not null default '{}'::jsonb,
  payment_method_code text not null,
  payment_method_label text not null,
  payment_status_code text not null default 'unpaid'
    check (payment_status_code in ('unpaid', 'pending_verification', 'paid', 'rejected')),
  payment_proof_url text,
  order_status_code text not null default 'submitted'
    references public.order_status_catalog(code),
  admin_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz
);

alter table public.print_orders
add column if not exists submission_files jsonb not null default '[]'::jsonb;

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.print_orders(id) on delete cascade,
  status_code text not null references public.order_status_catalog(code),
  changed_by_profile_id uuid references public.profiles(id) on delete set null,
  note text,
  changed_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.print_orders(id) on delete cascade,
  method_code text not null,
  amount numeric(12,2) not null default 0,
  status_code text not null default 'pending_verification'
    check (status_code in ('unpaid', 'pending_verification', 'paid', 'rejected')),
  proof_url text,
  reference_code text,
  verified_by_profile_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists payments_order_id_key
on public.payments(order_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.print_orders(id) on delete cascade,
  title text not null,
  message text not null,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'sms')),
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_account_id uuid references public.admin_accounts(id) on delete set null,
  profile_id uuid references public.profiles(id) on delete set null,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.file_scan_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text not null unique,
  storage_bucket text not null,
  storage_path text not null,
  file_name text not null,
  file_size bigint,
  last_modified bigint,
  scan_result jsonb not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists file_scan_cache_storage_lookup_idx
on public.file_scan_cache (storage_bucket, storage_path);

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.profiles
  where auth_user_id = auth.uid()
  limit 1
$$;

create or replace function public.current_admin_account_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.admin_accounts
  where auth_user_id = auth.uid()
    and is_active = true
  limit 1
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_accounts
    where auth_user_id = auth.uid()
      and is_active = true
  )
$$;

create or replace function public.default_branch_id()
returns uuid
language sql
stable
set search_path = public
as $$
  select id
  from public.branches
  where is_active = true
  order by is_default desc, name asc
  limit 1
$$;

create or replace function public.generate_reference_number()
returns text
language plpgsql
set search_path = public
as $$
declare
  candidate text;
begin
  loop
    candidate := 'PF-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7));
    exit when not exists (
      select 1 from public.print_orders where reference_number = candidate
    );
  end loop;

  return candidate;
end;
$$;

create or replace function public.before_insert_print_order()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  queue_date date;
begin
  if new.branch_id is null then
    new.branch_id := public.default_branch_id();
  end if;

  if new.reference_number is null or length(trim(new.reference_number)) = 0 then
    new.reference_number := public.generate_reference_number();
  end if;

  if new.guest_device_id is null and new.user_type_code = 'guest' then
    new.guest_device_id := 'guest-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
  end if;

  if new.payment_status_code is null then
    new.payment_status_code := case
      when new.payment_method_code = 'gcash' then 'pending_verification'
      else 'unpaid'
    end;
  end if;

  queue_date := timezone('utc', coalesce(new.created_at, now()))::date;

  if new.queue_number is null or new.queue_number <= 0 then
    select coalesce(max(queue_number), 0) + 1
    into new.queue_number
    from public.print_orders
    where branch_id = new.branch_id
      and timezone('utc', created_at)::date = queue_date;
  end if;

  return new;
end;
$$;

create or replace function public.before_update_print_order()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.order_status_code = 'completed' and old.order_status_code is distinct from new.order_status_code then
    new.completed_at := timezone('utc', now());
  end if;

  return new;
end;
$$;

create or replace function public.log_order_status_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, status_code, changed_by_profile_id, note)
    values (new.id, new.order_status_code, new.profile_id, 'Order created');
    return new;
  end if;

  if new.order_status_code is distinct from old.order_status_code then
    insert into public.order_status_history (order_id, status_code, changed_by_profile_id, note)
    values (
      new.id,
      new.order_status_code,
      public.current_profile_id(),
      coalesce(new.admin_notes, 'Status updated')
    );
  end if;

  return new;
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (auth_user_id, email, full_name, contact_number, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'contact_number',
    'customer'
  )
  on conflict (auth_user_id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    contact_number = coalesce(excluded.contact_number, public.profiles.contact_number);

  return new;
end;
$$;

create or replace function public.ensure_current_user_profile(
  p_email text default null,
  p_full_name text default null,
  p_contact_number text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_user_id uuid;
  v_auth_email text;
  v_profile_id uuid;
begin
  v_auth_user_id := auth.uid();

  if v_auth_user_id is null then
    raise exception 'Authenticated user required';
  end if;

  select email
  into v_auth_email
  from auth.users
  where id = v_auth_user_id
  limit 1;

  insert into public.profiles (
    auth_user_id,
    email,
    full_name,
    contact_number,
    role
  )
  values (
    v_auth_user_id,
    coalesce(nullif(trim(p_email), ''), coalesce(v_auth_email, '')),
    nullif(trim(p_full_name), ''),
    nullif(trim(p_contact_number), ''),
    'customer'
  )
  on conflict (auth_user_id) do update
  set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    contact_number = coalesce(excluded.contact_number, public.profiles.contact_number)
  returning id into v_profile_id;

  return v_profile_id;
end;
$$;

create or replace function public.resolve_admin_login(p_username text)
returns table (
  email text,
  display_name text,
  is_active boolean
)
language sql
security definer
set search_path = public
as $$
  select
    admin_accounts.email,
    admin_accounts.display_name,
    admin_accounts.is_active
  from public.admin_accounts
  where lower(admin_accounts.username) = lower(trim(p_username))
  limit 1
$$;

create or replace function public.record_admin_login()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid;
begin
  v_admin_id := public.current_admin_account_id();

  if v_admin_id is null then
    return;
  end if;

  update public.admin_accounts
  set last_login_at = timezone('utc', now())
  where id = v_admin_id;

  insert into public.admin_audit_logs (
    admin_account_id,
    profile_id,
    entity_type,
    entity_id,
    action,
    details
  )
  values (
    v_admin_id,
    public.current_profile_id(),
    'admin_session',
    coalesce(auth.uid()::text, 'unknown'),
    'sign_in',
    jsonb_build_object('event', 'Admin signed in')
  );
end;
$$;

create or replace function public.record_admin_logout()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid;
begin
  v_admin_id := public.current_admin_account_id();

  if v_admin_id is null then
    return;
  end if;

  insert into public.admin_audit_logs (
    admin_account_id,
    profile_id,
    entity_type,
    entity_id,
    action,
    details
  )
  values (
    v_admin_id,
    public.current_profile_id(),
    'admin_session',
    coalesce(auth.uid()::text, 'unknown'),
    'sign_out',
    jsonb_build_object('event', 'Admin signed out')
  );
end;
$$;

create or replace function public.sync_admin_account_profile()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_profile_id uuid;
begin
  select id
  into v_profile_id
  from public.profiles
  where auth_user_id = new.auth_user_id
  limit 1;

  if v_profile_id is not null then
    new.profile_id := coalesce(new.profile_id, v_profile_id);

    update public.profiles
    set
      email = new.email,
      full_name = new.display_name,
      role = 'admin',
      is_active = new.is_active
    where id = v_profile_id;
  end if;

  return new;
end;
$$;

create or replace function public.audit_admin_row_change()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_record record;
  v_details jsonb;
begin
  if not public.is_admin() then
    return coalesce(new, old);
  end if;

  v_record := coalesce(new, old);

  if tg_op = 'INSERT' then
    v_details := jsonb_build_object('after', to_jsonb(new));
  elsif tg_op = 'UPDATE' then
    v_details := jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new));
  else
    v_details := jsonb_build_object('before', to_jsonb(old));
  end if;

  insert into public.admin_audit_logs (
    admin_account_id,
    profile_id,
    entity_type,
    entity_id,
    action,
    details
  )
  values (
    public.current_admin_account_id(),
    public.current_profile_id(),
    tg_table_name,
    coalesce(v_record.id::text, 'n/a'),
    lower(tg_op),
    v_details
  );

  return coalesce(new, old);
end;
$$;

create or replace function public.sync_payment_record_from_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.payments (
    order_id,
    method_code,
    amount,
    status_code,
    proof_url,
    reference_code,
    verified_by_profile_id,
    notes
  )
  values (
    new.id,
    new.payment_method_code,
    new.estimated_total,
    new.payment_status_code,
    new.payment_proof_url,
    new.reference_number,
    case
      when new.payment_status_code in ('paid', 'rejected') and public.current_profile_id() is not null
        then public.current_profile_id()
      else null
    end,
    new.admin_notes
  )
  on conflict (order_id) do update
  set
    method_code = excluded.method_code,
    amount = excluded.amount,
    status_code = excluded.status_code,
    proof_url = excluded.proof_url,
    reference_code = excluded.reference_code,
    verified_by_profile_id = case
      when excluded.status_code in ('paid', 'rejected') and public.current_profile_id() is not null
        then public.current_profile_id()
      else public.payments.verified_by_profile_id
    end,
    notes = excluded.notes,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

create or replace function public.track_print_order(p_reference_number text)
returns table (
  id uuid,
  branch_id uuid,
  profile_id uuid,
  guest_device_id text,
  reference_number text,
  queue_number integer,
  user_type_code text,
  customer_name text,
  customer_email text,
  customer_contact text,
  submission_type_code text,
  submission_label text,
  submission_link text,
  submission_note text,
  submission_files jsonb,
  page_count integer,
  copies integer,
  paper_size_code text,
  paper_size_label text,
  color_mode_code text,
  color_mode_label text,
  print_side_code text,
  print_side_label text,
  orientation_code text,
  orientation_label text,
  finishing_code text,
  finishing_label text,
  page_range text,
  pages_per_sheet integer,
  notes text,
  estimated_total numeric,
  pricing_breakdown jsonb,
  payment_method_code text,
  payment_method_label text,
  payment_status_code text,
  payment_proof_url text,
  order_status_code text,
  admin_notes text,
  created_at timestamptz,
  updated_at timestamptz,
  completed_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    o.id,
    o.branch_id,
    o.profile_id,
    o.guest_device_id,
    o.reference_number,
    o.queue_number,
    o.user_type_code,
    o.customer_name,
    o.customer_email,
    o.customer_contact,
    o.submission_type_code,
    o.submission_label,
    o.submission_link,
    o.submission_note,
    o.submission_files,
    o.page_count,
    o.copies,
    o.paper_size_code,
    o.paper_size_label,
    o.color_mode_code,
    o.color_mode_label,
    o.print_side_code,
    o.print_side_label,
    o.orientation_code,
    o.orientation_label,
    o.finishing_code,
    o.finishing_label,
    o.page_range,
    o.pages_per_sheet,
    o.notes,
    o.estimated_total,
    o.pricing_breakdown,
    o.payment_method_code,
    o.payment_method_label,
    o.payment_status_code,
    o.payment_proof_url,
    o.order_status_code,
    o.admin_notes,
    o.created_at,
    o.updated_at,
    o.completed_at
  from public.print_orders o
  where upper(o.reference_number) = upper(trim(p_reference_number))
  limit 1
$$;

create or replace view public.admin_order_overview
with (security_invoker = true)
as
select
  o.*,
  b.name as branch_name,
  p.full_name as profile_name,
  p.email as profile_email
from public.print_orders o
left join public.branches b on b.id = o.branch_id
left join public.profiles p on p.id = o.profile_id;

create or replace view public.customer_order_overview
with (security_invoker = true)
as
select
  o.*,
  b.name as branch_name
from public.print_orders o
left join public.branches b on b.id = o.branch_id;

create or replace view public.admin_customer_overview
with (security_invoker = true)
as
select
  p.id,
  p.auth_user_id,
  p.email,
  p.full_name,
  p.contact_number,
  p.role,
  p.is_active,
  count(o.id) as total_orders,
  count(o.id) filter (
    where o.order_status_code not in ('completed', 'cancelled')
  ) as active_orders,
  coalesce(sum(o.estimated_total), 0)::numeric(12,2) as total_spent,
  max(o.created_at) as last_order_at
from public.profiles p
left join public.print_orders o on o.profile_id = p.id
where p.role = 'customer'
group by
  p.id,
  p.auth_user_id,
  p.email,
  p.full_name,
  p.contact_number,
  p.role,
  p.is_active;

create or replace view public.admin_payment_overview
with (security_invoker = true)
as
select
  pay.id,
  pay.order_id,
  pay.method_code,
  pay.amount,
  pay.status_code,
  pay.proof_url,
  pay.reference_code,
  pay.verified_by_profile_id,
  verifier.full_name as verified_by_name,
  pay.notes,
  pay.created_at,
  pay.updated_at,
  o.reference_number,
  o.customer_name,
  o.payment_method_label
from public.payments pay
join public.print_orders o on o.id = pay.order_id
left join public.profiles verifier on verifier.id = pay.verified_by_profile_id;

create or replace view public.admin_audit_overview
with (security_invoker = true)
as
select
  logs.id,
  logs.admin_account_id,
  logs.profile_id,
  logs.entity_type,
  logs.entity_id,
  logs.action,
  logs.details,
  logs.created_at,
  admins.username as admin_username,
  admins.display_name as admin_display_name
from public.admin_audit_logs logs
left join public.admin_accounts admins on admins.id = logs.admin_account_id;

drop trigger if exists set_branches_updated_at on public.branches;
create trigger set_branches_updated_at
before update on public.branches
for each row execute function public.set_updated_at();

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_admin_accounts_updated_at on public.admin_accounts;
create trigger set_admin_accounts_updated_at
before update on public.admin_accounts
for each row execute function public.set_updated_at();

drop trigger if exists set_print_option_groups_updated_at on public.print_option_groups;
create trigger set_print_option_groups_updated_at
before update on public.print_option_groups
for each row execute function public.set_updated_at();

drop trigger if exists set_print_option_values_updated_at on public.print_option_values;
create trigger set_print_option_values_updated_at
before update on public.print_option_values
for each row execute function public.set_updated_at();

drop trigger if exists set_payment_methods_updated_at on public.payment_methods;
create trigger set_payment_methods_updated_at
before update on public.payment_methods
for each row execute function public.set_updated_at();

drop trigger if exists set_order_status_catalog_updated_at on public.order_status_catalog;
create trigger set_order_status_catalog_updated_at
before update on public.order_status_catalog
for each row execute function public.set_updated_at();

drop trigger if exists set_print_orders_updated_at on public.print_orders;
create trigger set_print_orders_updated_at
before update on public.print_orders
for each row execute function public.set_updated_at();

drop trigger if exists set_payments_updated_at on public.payments;
create trigger set_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

drop trigger if exists set_file_scan_cache_updated_at on public.file_scan_cache;
create trigger set_file_scan_cache_updated_at
before update on public.file_scan_cache
for each row execute function public.set_updated_at();

drop trigger if exists before_insert_print_order_trigger on public.print_orders;
create trigger before_insert_print_order_trigger
before insert on public.print_orders
for each row execute function public.before_insert_print_order();

drop trigger if exists before_update_print_order_trigger on public.print_orders;
create trigger before_update_print_order_trigger
before update on public.print_orders
for each row execute function public.before_update_print_order();

drop trigger if exists log_order_status_history_trigger on public.print_orders;
create trigger log_order_status_history_trigger
after insert or update of order_status_code on public.print_orders
for each row execute function public.log_order_status_history();

drop trigger if exists sync_order_payment_trigger on public.print_orders;
create trigger sync_order_payment_trigger
after insert or update of
  payment_method_code,
  estimated_total,
  payment_status_code,
  payment_proof_url,
  admin_notes
on public.print_orders
for each row execute function public.sync_payment_record_from_order();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

drop trigger if exists sync_admin_account_profile_trigger on public.admin_accounts;
create trigger sync_admin_account_profile_trigger
before insert or update on public.admin_accounts
for each row execute function public.sync_admin_account_profile();

drop trigger if exists audit_print_orders_trigger on public.print_orders;
create trigger audit_print_orders_trigger
after update or delete on public.print_orders
for each row execute function public.audit_admin_row_change();

drop trigger if exists audit_payment_methods_trigger on public.payment_methods;
create trigger audit_payment_methods_trigger
after insert or update or delete on public.payment_methods
for each row execute function public.audit_admin_row_change();

drop trigger if exists audit_print_option_values_trigger on public.print_option_values;
create trigger audit_print_option_values_trigger
after insert or update or delete on public.print_option_values
for each row execute function public.audit_admin_row_change();

drop trigger if exists audit_branches_trigger on public.branches;
create trigger audit_branches_trigger
after insert or update or delete on public.branches
for each row execute function public.audit_admin_row_change();

drop trigger if exists audit_profiles_trigger on public.profiles;
create trigger audit_profiles_trigger
after update on public.profiles
for each row execute function public.audit_admin_row_change();

alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.admin_accounts enable row level security;
alter table public.print_option_groups enable row level security;
alter table public.print_option_values enable row level security;
alter table public.payment_methods enable row level security;
alter table public.order_status_catalog enable row level security;
alter table public.print_orders enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.file_scan_cache enable row level security;

drop policy if exists "branches are viewable by everyone" on public.branches;
create policy "branches are viewable by everyone"
on public.branches
for select
using (is_active = true);

drop policy if exists "option groups are viewable by everyone" on public.print_option_groups;
create policy "option groups are viewable by everyone"
on public.print_option_groups
for select
using (is_active = true);

drop policy if exists "option values are viewable by everyone" on public.print_option_values;
create policy "option values are viewable by everyone"
on public.print_option_values
for select
using (is_active = true);

drop policy if exists "payment methods are viewable by everyone" on public.payment_methods;
create policy "payment methods are viewable by everyone"
on public.payment_methods
for select
using (is_active = true);

drop policy if exists "statuses are viewable by everyone" on public.order_status_catalog;
create policy "statuses are viewable by everyone"
on public.order_status_catalog
for select
using (true);

drop policy if exists "users can read own profile" on public.profiles;
create policy "users can read own profile"
on public.profiles
for select
to authenticated
using (auth.uid() = auth_user_id);

drop policy if exists "admins can read admin accounts" on public.admin_accounts;
create policy "admins can read admin accounts"
on public.admin_accounts
for select
to authenticated
using (public.is_admin());

drop policy if exists "admins can manage admin accounts" on public.admin_accounts;
create policy "admins can manage admin accounts"
on public.admin_accounts
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "users can update own profile" on public.profiles;
create policy "users can update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = auth_user_id)
with check (auth.uid() = auth_user_id);

drop policy if exists "users can insert own profile" on public.profiles;
create policy "users can insert own profile"
on public.profiles
for insert
to authenticated
with check (auth.uid() = auth_user_id);

drop policy if exists "admins manage all profiles" on public.profiles;
create policy "admins manage all profiles"
on public.profiles
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "guests can create guest orders" on public.print_orders;
create policy "guests can create guest orders"
on public.print_orders
for insert
to anon, authenticated
with check (
  user_type_code = 'guest'
  and profile_id is null
);

drop policy if exists "users can create own orders" on public.print_orders;
create policy "users can create own orders"
on public.print_orders
for insert
to authenticated
with check (
  user_type_code = 'registered'
  and profile_id = public.current_profile_id()
);

drop policy if exists "users can read own orders" on public.print_orders;
create policy "users can read own orders"
on public.print_orders
for select
to authenticated
using (
  public.is_admin()
  or profile_id = public.current_profile_id()
);

drop policy if exists "admins can update all orders" on public.print_orders;
create policy "admins can update all orders"
on public.print_orders
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins can delete all orders" on public.print_orders;
create policy "admins can delete all orders"
on public.print_orders
for delete
to authenticated
using (public.is_admin());

drop policy if exists "users can read order history" on public.order_status_history;
create policy "users can read order history"
on public.order_status_history
for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.print_orders o
    where o.id = order_id
      and o.profile_id = public.current_profile_id()
  )
);

drop policy if exists "admins manage order history" on public.order_status_history;
create policy "admins manage order history"
on public.order_status_history
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "users can read payments" on public.payments;
create policy "users can read payments"
on public.payments
for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.print_orders o
    where o.id = order_id
      and o.profile_id = public.current_profile_id()
  )
);

drop policy if exists "admins manage payments" on public.payments;
create policy "admins manage payments"
on public.payments
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "users can read own notifications" on public.notifications;
create policy "users can read own notifications"
on public.notifications
for select
to authenticated
using (
  public.is_admin()
  or profile_id = public.current_profile_id()
);

drop policy if exists "users can update own notifications" on public.notifications;
create policy "users can update own notifications"
on public.notifications
for update
to authenticated
using (
  public.is_admin()
  or profile_id = public.current_profile_id()
)
with check (
  public.is_admin()
  or profile_id = public.current_profile_id()
);

drop policy if exists "admins manage notifications" on public.notifications;
create policy "admins manage notifications"
on public.notifications
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins read audit logs" on public.admin_audit_logs;
create policy "admins read audit logs"
on public.admin_audit_logs
for select
to authenticated
using (public.is_admin());

drop policy if exists "admins write audit logs" on public.admin_audit_logs;
create policy "admins write audit logs"
on public.admin_audit_logs
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "admins manage branches" on public.branches;
create policy "admins manage branches"
on public.branches
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins manage option groups" on public.print_option_groups;
create policy "admins manage option groups"
on public.print_option_groups
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins manage option values" on public.print_option_values;
create policy "admins manage option values"
on public.print_option_values
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins manage payment methods" on public.payment_methods;
create policy "admins manage payment methods"
on public.payment_methods
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins manage statuses" on public.order_status_catalog;
create policy "admins manage statuses"
on public.order_status_catalog
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

revoke all on function public.current_profile_id() from public;
revoke all on function public.current_admin_account_id() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.ensure_current_user_profile(text, text, text) from public, anon;
grant execute on function public.track_print_order(text) to anon, authenticated;
grant execute on function public.resolve_admin_login(text) to anon, authenticated;
grant execute on function public.current_profile_id() to anon, authenticated;
grant execute on function public.current_admin_account_id() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.ensure_current_user_profile(text, text, text) to authenticated;
grant execute on function public.record_admin_login() to authenticated;
grant execute on function public.record_admin_logout() to authenticated;

insert into public.branches (slug, name, contact_number, email, is_default, is_active)
values ('main', 'PrintFlow Main Branch', '09123456789', 'hello@printflow.local', true, true)
on conflict (slug) do update
set
  name = excluded.name,
  contact_number = excluded.contact_number,
  email = excluded.email,
  is_default = excluded.is_default,
  is_active = excluded.is_active;

insert into public.print_option_groups (code, label, description, sort_order)
values
  ('paper_size', 'Paper Size', 'Available paper sizes for print jobs', 1),
  ('color_mode', 'Color Mode', 'Black and white or colored output', 2),
  ('print_side', 'Print Side', 'Single-sided or double-sided printing', 3),
  ('orientation', 'Orientation', 'Portrait or landscape layout', 4),
  ('finishing', 'Finishing', 'Optional finishing services', 5)
on conflict (code) do update
set
  label = excluded.label,
  description = excluded.description,
  sort_order = excluded.sort_order;

insert into public.print_option_values (group_code, code, label, pricing, is_default, sort_order)
values
  ('paper_size', 'a4', 'A4', '{"perPage":2}'::jsonb, true, 1),
  ('paper_size', 'short', 'Short', '{"perPage":2}'::jsonb, false, 2),
  ('paper_size', 'long', 'Long', '{"perPage":3}'::jsonb, false, 3),
  ('paper_size', 'letter', 'Letter', '{"perPage":2}'::jsonb, false, 4),
  ('paper_size', 'legal', 'Legal', '{"perPage":3}'::jsonb, false, 5),
  ('paper_size', 'a3', 'A3', '{"perPage":10}'::jsonb, false, 6),
  ('color_mode', 'bw', 'Black and White', '{}'::jsonb, true, 1),
  ('color_mode', 'colored', 'Colored', '{"perPage":5}'::jsonb, false, 2),
  ('print_side', 'single', 'Single-sided', '{"multiplier":1}'::jsonb, true, 1),
  ('print_side', 'double', 'Back-to-back / double-sided', '{"multiplier":0.9}'::jsonb, false, 2),
  ('orientation', 'portrait', 'Portrait', '{}'::jsonb, true, 1),
  ('orientation', 'landscape', 'Landscape', '{}'::jsonb, false, 2),
  ('finishing', 'none', 'None', '{}'::jsonb, true, 1),
  ('finishing', 'staple', 'Staple', '{"perCopy":2}'::jsonb, false, 2),
  ('finishing', 'bind', 'Bind', '{"perCopy":20}'::jsonb, false, 3),
  ('finishing', 'laminate', 'Laminate', '{"perCopy":15}'::jsonb, false, 4)
on conflict (group_code, code) do update
set
  label = excluded.label,
  pricing = excluded.pricing,
  is_default = excluded.is_default,
  sort_order = excluded.sort_order,
  is_active = true;

insert into public.payment_methods (
  code,
  label,
  instructions,
  is_online,
  is_default,
  account_name,
  account_number,
  qr_payload,
  sort_order
)
values
  (
    'cash',
    'Cash',
    'Pay at the counter before release.',
    false,
    true,
    null,
    null,
    null,
    1
  ),
  (
    'gcash',
    'GCash',
    'Send the payment and upload your proof for verification.',
    true,
    false,
    'PrintFlow Shop',
    '0912 345 6789',
    'GCash-09123456789',
    2
  )
on conflict (code) do update
set
  label = excluded.label,
  instructions = excluded.instructions,
  is_online = excluded.is_online,
  is_default = excluded.is_default,
  account_name = excluded.account_name,
  account_number = excluded.account_number,
  qr_payload = excluded.qr_payload,
  sort_order = excluded.sort_order,
  is_active = true;

insert into public.order_status_catalog (code, label, description, is_terminal, sort_order, visible_to_customer)
values
  ('submitted', 'Submitted', 'Order was created and is waiting for review', false, 1, true),
  ('under_review', 'Under Review', 'Staff is checking the job details', false, 2, true),
  ('pending_payment', 'Pending Payment', 'Awaiting customer payment before release to queue', false, 3, true),
  ('pending_verification', 'Pending Verification', 'Payment proof is being verified by staff', false, 4, true),
  ('ready_to_print', 'Ready to Print', 'Job is approved and ready for queue assignment', false, 5, true),
  ('printing', 'Printing', 'Job is currently being printed', false, 6, true),
  ('ready_for_pickup', 'Ready for Pickup', 'Job is finished and waiting for customer pickup', false, 7, true),
  ('completed', 'Completed', 'Order has been released to the customer', true, 8, true),
  ('cancelled', 'Cancelled', 'Order was cancelled', true, 9, true)
on conflict (code) do update
set
  label = excluded.label,
  description = excluded.description,
  is_terminal = excluded.is_terminal,
  sort_order = excluded.sort_order,
  visible_to_customer = excluded.visible_to_customer;

update public.print_orders
set submission_files = case
  when jsonb_typeof(submission_files) = 'array' and jsonb_array_length(submission_files) > 0
    then submission_files
  when coalesce(trim(submission_label), '') <> ''
    then jsonb_build_array(trim(submission_label))
  else '[]'::jsonb
end;

update public.print_option_values
set
  pricing = '{}'::jsonb,
  metadata = jsonb_build_object(
    'pricingNote',
    'Base print cost is controlled by color mode in the current pricing model.'
  )
where group_code = 'paper_size';

update public.print_option_values
set
  pricing = '{"perPage":4}'::jsonb,
  metadata = jsonb_build_object(
    'pricingMode', 'per_page',
    'priceRange', jsonb_build_object('min', 4, 'max', 4)
  ),
  description = 'Black and white printing at Php 4 per page.'
where group_code = 'color_mode'
  and code = 'bw';

update public.print_option_values
set
  pricing = '{"perPage":10}'::jsonb,
  metadata = jsonb_build_object(
    'pricingMode', 'per_page',
    'priceRange', jsonb_build_object('min', 10, 'max', 10)
  ),
  description = 'Colored printing at Php 10 per page.'
where group_code = 'color_mode'
  and code = 'colored';

update public.print_option_values
set
  pricing = '{"multiplier":1}'::jsonb,
  description = 'Single-sided printing keeps the standard per-page rate.'
where group_code = 'print_side'
  and code = 'single';

update public.print_option_values
set
  pricing = '{"multiplier":1}'::jsonb,
  description = 'Double-sided uses the same per-page rate as single-sided.'
where group_code = 'print_side'
  and code = 'double';

insert into public.print_option_values (
  group_code,
  code,
  label,
  description,
  pricing,
  metadata,
  is_default,
  sort_order,
  is_active
)
values
  (
    'finishing',
    'bind',
    'Coil / Ring Bind',
    'Estimated local shop range: Php 120 to Php 150 per copy.',
    '{"perCopy":120}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 120, 'max', 150)
    ),
    false,
    3,
    true
  ),
  (
    'finishing',
    'softbound',
    'Softbound',
    'Estimated local shop range: Php 130 to Php 200 per copy.',
    '{"perCopy":130}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 130, 'max', 200)
    ),
    false,
    4,
    true
  ),
  (
    'finishing',
    'hardbound',
    'Hardbound / Thesis',
    'Estimated local shop range: Php 300 to Php 400+ per copy.',
    '{"perCopy":300}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 300, 'max', 400)
    ),
    false,
    5,
    true
  ),
  (
    'finishing',
    'laminate',
    'Laminate',
    'Lamination estimate depends on paper size and is charged per sheet.',
    '{"perPage":35}'::jsonb,
    jsonb_build_object(
      'category', 'lamination',
      'paperSizePricing', jsonb_build_object(
        'short', 35,
        'a4', 35,
        'letter', 35,
        'long', 50,
        'legal', 50,
        'a3', 60
      ),
      'priceRange', jsonb_build_object('min', 15, 'max', 60)
    ),
    false,
    6,
    true
  )
on conflict (group_code, code) do update
set
  label = excluded.label,
  description = excluded.description,
  pricing = excluded.pricing,
  metadata = excluded.metadata,
  is_default = excluded.is_default,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

create or replace function public.link_admin_account_by_email(
  p_email text,
  p_username text,
  p_display_name text,
  p_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_profile_id uuid;
  v_admin_account_id uuid;
begin
  select id
  into v_user_id
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_user_id is null then
    raise exception
      'No auth user found for email %. Create the auth user first in Supabase Dashboard, then rerun supabase/printflow_schema.sql.',
      p_email;
  end if;

  insert into public.profiles (
    auth_user_id,
    email,
    full_name,
    role,
    is_active
  )
  values (
    v_user_id,
    trim(p_email),
    trim(p_display_name),
    'admin',
    p_is_active
  )
  on conflict (auth_user_id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    role = 'admin',
    is_active = excluded.is_active
  returning id into v_profile_id;

  insert into public.admin_accounts (
    auth_user_id,
    profile_id,
    username,
    email,
    display_name,
    is_active
  )
  values (
    v_user_id,
    v_profile_id,
    trim(p_username),
    trim(p_email),
    trim(p_display_name),
    p_is_active
  )
  on conflict (auth_user_id) do update
  set
    profile_id = excluded.profile_id,
    username = excluded.username,
    email = excluded.email,
    display_name = excluded.display_name,
    is_active = excluded.is_active
  returning id into v_admin_account_id;

  insert into public.admin_audit_logs (
    admin_account_id,
    profile_id,
    entity_type,
    entity_id,
    action,
    details
  )
  values (
    v_admin_account_id,
    v_profile_id,
    'admin_accounts',
    v_admin_account_id::text,
    'linked',
    jsonb_build_object(
      'email', trim(p_email),
      'username', trim(p_username),
      'display_name', trim(p_display_name),
      'is_active', p_is_active
    )
  );

  return v_admin_account_id;
end;
$$;

revoke all on function public.link_admin_account_by_email(text, text, text, boolean) from public, anon, authenticated;

-- IMPORTANT:
-- Create the admin auth user first in Supabase Dashboard > Authentication > Users:
-- email: printflow-admin@printflow.local
-- password: printflow_admin
-- user metadata full_name: PrinFlow SuperAdmin
-- auto-confirm email: enabled
--
-- This schema will automatically link that auth user into the PrintFlow admin tables
-- if it already exists. If you create the admin auth user later, rerun this same file.

do $$
begin
  if exists (
    select 1
    from auth.users
    where lower(email) = lower('printflow-admin@printflow.local')
  ) then
    perform public.link_admin_account_by_email(
      'printflow-admin@printflow.local',
      'printflow admin',
      'PrinFlow SuperAdmin',
      true
    );
  else
    raise notice
      'Admin auth user not found. Create printflow-admin@printflow.local in Supabase Authentication, then rerun supabase/printflow_schema.sql to link the admin account.';
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('printflow-order-files', 'printflow-order-files', false, 104857600),
  ('printflow-payment-proofs', 'printflow-payment-proofs', false, 104857600)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit;

drop policy if exists "printflow owners and admins can read order files" on storage.objects;
create policy "printflow owners and admins can read order files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'printflow-order-files'
  and (
    public.is_admin()
    or split_part(name, '/', 2) = auth.uid()::text
  )
);

drop policy if exists "printflow owners and admins can read payment proofs" on storage.objects;
create policy "printflow owners and admins can read payment proofs"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'printflow-payment-proofs'
  and (
    public.is_admin()
    or split_part(name, '/', 2) = auth.uid()::text
  )
);

drop policy if exists "printflow guests and users can upload order files" on storage.objects;
create policy "printflow guests and users can upload order files"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'printflow-order-files'
  and split_part(name, '/', 1) = 'submission'
  and (
    auth.role() = 'anon'
    or public.is_admin()
    or split_part(name, '/', 2) = auth.uid()::text
  )
);

drop policy if exists "printflow guests and users can upload payment proofs" on storage.objects;
create policy "printflow guests and users can upload payment proofs"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'printflow-payment-proofs'
  and split_part(name, '/', 1) = 'payment_proof'
  and (
    auth.role() = 'anon'
    or public.is_admin()
    or split_part(name, '/', 2) = auth.uid()::text
  )
);

grant usage on schema public to anon, authenticated;
grant select on public.branches to anon, authenticated;
grant select on public.print_option_groups to anon, authenticated;
grant select on public.print_option_values to anon, authenticated;
grant select on public.payment_methods to anon, authenticated;
grant select on public.order_status_catalog to anon, authenticated;
grant insert on public.print_orders to anon, authenticated;
grant select, update, delete on public.print_orders to authenticated;
grant select on public.order_status_history to authenticated;
grant insert, select, update on public.payments to authenticated;
grant select, update on public.notifications to authenticated;
grant select, update on public.profiles to authenticated;
grant insert on public.profiles to authenticated;
grant select, insert, update, delete on public.admin_accounts to authenticated;
grant select, insert on public.admin_audit_logs to authenticated;
grant select on public.admin_order_overview to authenticated;
grant select on public.customer_order_overview to authenticated;
grant select on public.admin_customer_overview to authenticated;
grant select on public.admin_payment_overview to authenticated;
grant select on public.admin_audit_overview to authenticated;
grant insert, update, delete on public.branches to authenticated;
grant insert, update, delete on public.print_option_groups to authenticated;
grant insert, update, delete on public.print_option_values to authenticated;
grant insert, update, delete on public.payment_methods to authenticated;
grant insert, update, delete on public.order_status_catalog to authenticated;
grant select, insert, update on public.file_scan_cache to service_role;
