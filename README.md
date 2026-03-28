# PrintFlow

PrintFlow now ships as two separate Vite apps in the same repository:

- Customer portal at the repo root
- Admin portal in [`admin/`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/admin)

This keeps customer login and admin login on separate deployments in Vercel.

## Run locally

Customer portal:

1. Install dependencies in the repo root:
   `npm install`
2. Copy `.env.example` to `.env.local`.
3. Set:
   `VITE_SUPABASE_URL`
   `VITE_SUPABASE_ANON_KEY`
   `VITE_SUPABASE_STORAGE_KEY=printflow-customer-auth`
4. Run:
   `npm run dev`
5. Open:
   `http://localhost:5173`

Admin portal:

1. Copy [`admin/.env.example`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/admin/.env.example) to `admin/.env.local`.
2. Set:
   `VITE_SUPABASE_URL`
   `VITE_SUPABASE_ANON_KEY`
   `VITE_SUPABASE_STORAGE_KEY=printflow-admin-auth`
3. From [`admin/`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/admin), run:
   `npm run dev`
4. Open:
   `http://localhost:5174`

## Deploy on Vercel

Create two separate Vercel projects from the same repository.

Customer portal project:

1. Root Directory: repository root
2. Framework: Vite
3. Env vars:
   `VITE_SUPABASE_URL`
   `VITE_SUPABASE_ANON_KEY`
   `VITE_SUPABASE_STORAGE_KEY=printflow-customer-auth`
4. [`vercel.json`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/vercel.json) keeps React Router routes working.

Admin portal project:

1. Root Directory: `admin`
2. Framework: Vite
3. Env vars:
   `VITE_SUPABASE_URL`
   `VITE_SUPABASE_ANON_KEY`
   `VITE_SUPABASE_STORAGE_KEY=printflow-admin-auth`
4. [`admin/vercel.json`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/admin/vercel.json) keeps the admin SPA routes working.

Recommended setup:

- Customer domain: `your-main-domain.com`
- Admin domain or subdomain: `admin.your-main-domain.com`

## PWA support

- PrintFlow now ships with a web app manifest and service worker through Vite PWA.
- After deployment, supported browsers can install the app to the home screen.
- Static app assets are cached for faster repeat visits, but live Supabase data still needs an internet connection.

## Supabase setup

1. Open your Supabase SQL editor.
2. Create the admin auth user in Supabase Dashboard > Authentication > Users:
   - email: `printflow-admin@printflow.local`
   - password: `printflow_admin`
   - user metadata `full_name`: `PrinFlow SuperAdmin`
   - auto-confirm email: enabled
3. Run `supabase/printflow_schema.sql`.
4. If you created the admin auth user after the first schema run, rerun `supabase/printflow_schema.sql` once so it can link the admin account.
5. Sign in through the separate admin portal:
   - username: `printflow admin`
   - password: `printflow_admin`
6. If you previously used an older experimental PrintFlow database layout, reset the project database in Supabase before running the consolidated schema.

## Current app behavior

- If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app uses Supabase auth and database tables.
- If those env vars are missing, the app stays unconfigured and no live data can load.
- Guest reference numbers are saved in local storage on the same device for better tracking UX.
- Admin audit logs are stored in `public.admin_audit_logs`.
- Customer login only accepts customer accounts.
- Admin login now lives only in [`admin/`](/c:/Users/Christopher%20x%20Angel/Documents/printFlow/admin).
