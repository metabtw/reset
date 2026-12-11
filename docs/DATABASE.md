# Database design

All application tables use UUID identifiers and explicit owner foreign keys. Parameter-scoped tables use composite foreign keys to enforce same-owner relationships. Owners alone can select or change their rows. Files use a private bucket with owner-prefixed paths.

- Profiles store onboarding, settings and dashboard preferences.
- Categories and parameters describe user-owned tracking definitions.
- Rules hold effective-dated schedules and goals with independent periods and aggregation methods.
- Entries store typed JSON observations, local calendar dates, optional UTC event times and notes.
- Domain records represent relationships or structured events that do not fit a scalar metric. Photo metadata refers to private Storage objects.
- A transactional RPC initializes onboarding and restores versioned tabular backups. Storage files follow a separate lifecycle from database transactions.

The foundation migration defines the owner policies and grants API access explicitly to the authenticated role. The module-defaults migration installs newly enabled templates in the same transaction as profile updates. Duplicate templates are prevented per owner. Domain records validate book and workout-plan parents and the server resolves exercise references for training forms. Entries use a partial unique index to prevent duplicate single-entry days.

Photo uploads write to an owner prefix within `reset-private`. Metadata and files are written to separate services. The photo endpoint compensates for a failed metadata insert by removing the object. A short-lived signed URL is created only after reading the owner's metadata under RLS. The v2 backup uses individually authorized requests for photos and restores tabular data atomically before uploading attachments.

The phase-completion migration snapshots cadence, aggregation and tracking windows onto dated parameter rules. It supplements each rule with optional per-weekday target overrides. Weekly and monthly cadence schedules a check-in on the last selected weekday in each interval. Archived intervals remain historical when a parameter is reactivated.

Book covers use a stable owner-scoped book key. The book key survives record-ID remapping during a backup restore. A database trigger validates the owner relationship when attaching a cover. Storage writes require an existing owner profile, including when a previously issued JWT remains valid.
