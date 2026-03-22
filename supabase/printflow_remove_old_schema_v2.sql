-- PrintFlow cleanup script v2
-- Run this first in the Supabase SQL editor if you want to remove
-- the previously created PrintFlow database objects before reapplying
-- a newer schema file.
--
-- Notes:
-- 1. This removes PrintFlow tables, views, triggers, functions, policies,
--    and the seeded PrintFlow admin auth user.
-- 2. It does NOT delete unrelated auth users from your project.
-- 3. After this finishes, run the next versioned schema file.

-- Remove the auth trigger first because it lives on auth.users.
drop trigger if exists on_auth_user_created on auth.users;

-- Remove the seeded PrintFlow admin auth account if it exists.
do $$
declare
  v_admin_user_id uuid;
begin
  select id
  into v_admin_user_id
  from auth.users
  where email = 'printflow-admin@printflow.local'
  limit 1;

  if v_admin_user_id is not null then
    delete from auth.identities where user_id = v_admin_user_id;
    delete from auth.users where id = v_admin_user_id;
  end if;
end $$;

-- Drop PrintFlow views.
drop view if exists public.admin_audit_overview cascade;
drop view if exists public.admin_payment_overview cascade;
drop view if exists public.admin_customer_overview cascade;
drop view if exists public.customer_order_overview cascade;
drop view if exists public.admin_order_overview cascade;

-- Drop PrintFlow tables.
drop table if exists public.admin_audit_logs cascade;
drop table if exists public.notifications cascade;
drop table if exists public.payments cascade;
drop table if exists public.order_status_history cascade;
drop table if exists public.print_orders cascade;
drop table if exists public.order_status_catalog cascade;
drop table if exists public.payment_methods cascade;
drop table if exists public.print_option_values cascade;
drop table if exists public.print_option_groups cascade;
drop table if exists public.admin_accounts cascade;
drop table if exists public.profiles cascade;
drop table if exists public.branches cascade;

-- Drop PrintFlow functions.
drop function if exists public.track_print_order(text) cascade;
drop function if exists public.sync_payment_record_from_order() cascade;
drop function if exists public.audit_admin_row_change() cascade;
drop function if exists public.sync_admin_account_profile() cascade;
drop function if exists public.record_admin_logout() cascade;
drop function if exists public.record_admin_login() cascade;
drop function if exists public.resolve_admin_login(text) cascade;
drop function if exists public.handle_new_auth_user() cascade;
drop function if exists public.log_order_status_history() cascade;
drop function if exists public.before_update_print_order() cascade;
drop function if exists public.before_insert_print_order() cascade;
drop function if exists public.generate_reference_number() cascade;
drop function if exists public.default_branch_id() cascade;
drop function if exists public.is_admin() cascade;
drop function if exists public.current_admin_account_id() cascade;
drop function if exists public.current_profile_id() cascade;
drop function if exists public.set_updated_at() cascade;
drop function if exists public.link_admin_account_by_email(text, text, text, boolean) cascade;
