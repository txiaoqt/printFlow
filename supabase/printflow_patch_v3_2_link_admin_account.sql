-- PrintFlow patch v3.2
-- Applies only the admin account linking step.
-- Run this after `supabase/printflow_schema_v3.sql`.
--
-- Important:
-- Create this auth user first in Supabase Dashboard > Authentication > Users:
-- email: printflow-admin@printflow.local
-- password: printflow_admin
-- user metadata full_name: PrinFlow SuperAdmin
-- auto-confirm email: enabled

do $$
declare
  v_auth_user_id uuid;
  v_admin_account_id uuid;
begin
  if to_regprocedure('public.link_admin_account_by_email(text, text, text, boolean)') is null then
    raise exception 'Missing function public.link_admin_account_by_email(...). Run supabase/printflow_schema_v3.sql first.';
  end if;

  select id
  into v_auth_user_id
  from auth.users
  where lower(email) = lower('printflow-admin@printflow.local')
  limit 1;

  if v_auth_user_id is null then
    raise exception
      'Admin auth user not found for email %. Create it first in Supabase Authentication > Users, then rerun this patch.',
      'printflow-admin@printflow.local';
  end if;

  v_admin_account_id := public.link_admin_account_by_email(
    'printflow-admin@printflow.local',
    'printflow admin',
    'PrinFlow SuperAdmin',
    true
  );

  raise notice 'Linked admin auth user % to admin account %', v_auth_user_id, v_admin_account_id;
end;
$$;

select
  id,
  auth_user_id,
  profile_id,
  username,
  email,
  display_name,
  is_active,
  created_at
from public.admin_accounts
where lower(username) = lower('printflow admin');
