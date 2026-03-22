-- PrintFlow patch v3.4
-- Fixes recursive RLS helper lookups and order insert trigger execution.
-- Run this on projects that already have `supabase/printflow_schema_v3.sql`.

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

revoke all on function public.current_profile_id() from public;
revoke all on function public.current_admin_account_id() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_profile_id() to anon, authenticated;
grant execute on function public.current_admin_account_id() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
