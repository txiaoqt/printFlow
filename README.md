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
2. Create the admin auth user in Supabase Dashboard > Authentication > Users:
   - email: `printflow-admin@printflow.local`
   - password: `printflow_admin`
   - user metadata `full_name`: `PrinFlow SuperAdmin`
   - auto-confirm email: enabled
3. Run `supabase/printflow_schema.sql`.
4. If you created the admin auth user after the first schema run, rerun `supabase/printflow_schema.sql` once so it can link the admin account.
5. Sign in through the app using the admin tab on the login screen:
   - username: `printflow admin`
   - password: `printflow_admin`
6. If you previously used an older experimental PrintFlow database layout, reset the project database in Supabase before running the consolidated schema.

## Current app behavior

- If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app uses Supabase auth and database tables.
- If those env vars are missing, the app stays unconfigured and no live data can load.
- Guest reference numbers are saved in local storage on the same device for better tracking UX.
- Admin audit logs are stored in `public.admin_audit_logs`.
