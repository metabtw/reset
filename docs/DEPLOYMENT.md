# Supabase and Vercel deployment

1. Create or select a dedicated Supabase project for RESET. Disable **Allow new users to sign up** and anonymous sign-ins under Authentication settings. Keep the Email provider enabled for owner password login. Disable providers you are not using.
2. Authenticate the Supabase CLI and link the repository to that verified project. Run `npx supabase db push --dry-run --linked`, review the planned migration, then run `npx supabase db push --linked` and confirm the intended target. The migration creates the tables, indexes, policies and private `reset-private` bucket. Keep the bucket private.
3. Open **Authentication → Users → Add user** in the Supabase Dashboard. Create a confirmed owner account with a unique email and strong password. Enter credentials directly through the provider UI. Set the production URL under Auth URL configuration once the domain is assigned.
4. Connect this repository to a new Vercel project using GitHub integration. Choose Next.js and Node.js 22 or later. Use `npm ci` and `npm run build`. Configure preview deployments with a separate Supabase project or leave preview backend variables unset.
5. Set the variables below in Vercel and verify the selected scope before deploying. Use the publishable browser-safe key for the SSR user client. Deploy with HTTPS and verify that `/dashboard` redirects signed-out requests to `/login`, onboarding persists after reload, and two test users see separate data.
6. In Safari, open the production URL and use Share → Add to Home Screen. Launch RESET from the home screen and verify its standalone presentation and offline indicator.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | The verified Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key, or local CLI anon key |
| `SUPABASE_SECRET_KEY` | Server-only secret or local service role key, used for account deletion |
| `RESET_ENABLE_DEMO` | Set to `0` on personal deployments. Use `1` to expose a synthetic, in-memory preview. |

The Vercel request body limit applies. The photo API accepts JPEG, PNG and WebP up to 4 MiB. JSON restore accepts up to 4 MB. No persistent application filesystem is required. V1 exports database records. V2 includes private photos. The browser restores each attachment separately and accepts JSON files up to 60 MB, subject to the 4 MB database payload limit.

To verify the deployed service against a disposable Supabase project, set the `RESET_TEST_SUPABASE_*` variables described in the README and `RESET_TEST_URL` to the app URL. With `RESET_TEST_STORAGE=1`, the Playwright suite covers authorization, book covers, signed URLs, backups, and account deletion. Run the synthetic demo tests in a preview that enables `RESET_ENABLE_DEMO=1`.
