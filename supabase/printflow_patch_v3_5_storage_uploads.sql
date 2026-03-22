-- PrintFlow patch v3.5
-- Creates private Supabase Storage buckets and policies for uploaded order files.
-- Run this after `supabase/printflow_schema_v3.sql` and `supabase/printflow_patch_v3_4_fix_rls_recursion.sql`.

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
