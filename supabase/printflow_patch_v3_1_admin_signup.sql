-- PrintFlow patch v3.1
-- Applies only the admin-account seed/link and customer profile sync fixes.
-- Run this only after `supabase/printflow_schema_v3.sql`.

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

revoke all on function public.ensure_current_user_profile(text, text, text) from public, anon;
grant execute on function public.ensure_current_user_profile(text, text, text) to authenticated;

do $$
begin
  if to_regprocedure('public.link_admin_account_by_email(text, text, text, boolean)') is null then
    raise exception 'Run supabase/printflow_schema_v3.sql first before applying this patch.';
  end if;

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
    raise notice 'Admin auth user not found. Create printflow-admin@printflow.local in Supabase Authentication, then rerun this patch.';
  end if;
end;
$$;
