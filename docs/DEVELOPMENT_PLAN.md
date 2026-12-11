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

The release requires a verified hosted Supabase project and Vercel configuration. The local browser suite includes synthetic flows and an opt-in test using a real GoTrue/PostgREST backend. SQL policy tests exercise owner isolation against PostgreSQL, including Storage path conditions. Browser installation on an iPhone and live Supabase Storage operations require separate deployment verification.
