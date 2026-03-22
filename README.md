# PrintFlow

PrintFlow is a print ordering and queue management app for walk-in guests, registered customers, and admin staff.

## Run locally

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and add your Supabase project URL and anon key.
3. Run the app:
   `npm run dev`
4. Open:
   `http://localhost:5173`

## Deploy on Vercel

1. Import the repository into Vercel.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project environment variables.
3. Deploy with the default Vite build settings.
4. The included [vercel.json](c:/Users/Christopher%20x%20Angel/Documents/printFlow/vercel.json) keeps React Router routes working on refresh and direct links.

## PWA support

- PrintFlow now ships with a web app manifest and service worker through Vite PWA.
- After deployment, supported browsers can install the app to the home screen.
- Static app assets are cached for faster repeat visits, but live Supabase data still needs an internet connection.

## Supabase setup

1. Open your Supabase SQL editor.
2. If you already ran an older PrintFlow schema, run `supabase/printflow_remove_old_schema_v2.sql` first.
3. Run the current versioned schema from `supabase/printflow_schema_v3.sql`.
4. Create the admin auth user in Supabase Dashboard > Authentication > Users:
   - email: `printflow-admin@printflow.local`
   - password: `printflow_admin`
   - user metadata `full_name`: `PrinFlow SuperAdmin`
   - auto-confirm email: enabled
5. Run `supabase/printflow_admin_setup_v3.sql` to link that auth user into `public.admin_accounts`.
6. Sign in through the app using the admin tab on the login screen:
   - username: `printflow admin`
   - password: `printflow_admin`
7. If you already have `v3` installed and only need the admin record plus signup/profile fixes, run `supabase/printflow_patch_v3_1_admin_signup.sql`.
8. If you already have `v3` installed and need the multi-file order picker plus updated print pricing, run `supabase/printflow_patch_v3_3_order_files_and_pricing.sql`.
9. If order submission throws `stack depth limit exceeded`, run `supabase/printflow_patch_v3_4_fix_rls_recursion.sql`.
10. If you want the actual uploaded order files and payment proofs stored in Supabase Storage for admin preview/download/printing, run `supabase/printflow_patch_v3_5_storage_uploads.sql`.

## Current app behavior

- If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app uses Supabase auth and database tables.
- If those env vars are missing, the app stays unconfigured and no live data can load.
- Guest reference numbers are saved in local storage on the same device for better tracking UX.
- Admin audit logs are stored in `public.admin_audit_logs`.
