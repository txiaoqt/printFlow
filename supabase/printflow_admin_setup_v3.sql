-- PrintFlow admin setup v3
-- Run this after `supabase/printflow_schema_v3.sql`.
--
-- Step 1:
-- Create this auth user first in Supabase Dashboard > Authentication > Users
-- Email: printflow-admin@printflow.local
-- Password: printflow_admin
-- Auto-confirm email: enabled
-- User metadata full_name: PrinFlow SuperAdmin
--
-- Step 2:
-- Run this file in the SQL editor to link that auth user into the
-- PrintFlow admin tables and audit trail.

select public.link_admin_account_by_email(
  'printflow-admin@printflow.local',
  'printflow admin',
  'PrinFlow SuperAdmin',
  true
);
