# RESET implementation plan

1. Create the App Router shell, owner-only Supabase authentication, onboarding, versioned parameters, daily dashboard and quick entry.
2. Reuse the parameter engine for ordinary metrics. Add domain logic for sleep, smoking, training, reading, journal and photos.
3. Build calendar history, range analytics, deterministic summaries and versioned data portability.
4. Add the PWA shell, responsive browser tests, RLS integration tests and Vercel deployment instructions.

Each phase is verified through its normal UI and database paths before release. See the verification log in this file for completed coverage.

## Implementation checklist

- [x] Phase 1 · App shell, profile and program onboarding, Supabase authentication, owner policies, custom parameters, dated rule revisions, dashboard and quick entry.
- [x] Phase 2 · Tracking templates, structured module forms, progress photos and private behavior views.
- [x] Phase 3 · Calendar history, parameter and domain trends, comparison ranges, deterministic summaries, versioned backups and CSV.
- [x] Phase 4 · PWA manifest and offline shell, responsive Web tests, SQL policy tests and deployment documentation.

The release requires a verified hosted Supabase project and Vercel configuration. The local browser suite includes synthetic flows and an opt-in test using a real GoTrue/PostgREST backend. SQL policy tests exercise owner isolation against PostgreSQL, including Storage path conditions. The follow-up adds a real local Storage test. Hosted deployment and installation on a physical iPhone remain release-environment checks.

## Acceptance follow-up

- [x] Phase 1 · Recurring weekday target overrides, weekly and monthly check-ins, custom tracking windows and dated scheduling and aggregation changes.
- [x] Phase 2 · Book-specific private covers, editable care reminders, target overlays for sleep and smoking, individual measurement units and reconciled meal totals.
- [x] Phase 3 · Calendar markers, date-range comparisons with actual date labels, grouped charts, weekly summaries and cover-aware backup and restore.
- [x] Phase 4 · Production-build browser tests, database policy tests and opt-in end-to-end tests for Supabase Auth, PostgREST and Storage.

Hosted Vercel deployment and physical iPhone installation are environment-dependent release checks. Use the [deployment guide](DEPLOYMENT.md) for the verified project configuration.

### Final verification

- Lint, strict TypeScript, PostgreSQL migration and RLS tests, and the Next.js production build.
- Six Playwright scenarios on the production build and responsive checks at 390, 430, 768 and 1440 pixels. The browser validates shell-only offline caching and account route protection.
- Local GoTrue and PostgREST checks for registration restrictions, login, onboarding, data persistence and full database restore.
- Local Supabase Storage checks for private upload, cross-account denial, signed image delivery, book-cover backup and restore, and account and file deletion.
