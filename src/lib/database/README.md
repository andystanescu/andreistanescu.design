# Database initialization

`../db.ts` opens the connection and invokes the initializer. Initialization runs
inside one `BEGIN IMMEDIATE` transaction, including extension hooks, starter
content and category migration. Failure rolls back both changes and migration
records.

Core schema changes are recorded by version in `core_schema_migrations`. Add a
new numbered migration; do not edit or reuse a version that could already be
installed. Existing unversioned databases run the first three idempotent legacy
upgrades before their versions are recorded. Keep extension hooks at their
existing positions: they continue to run when an extension is enabled later.

`starterContent.ts` contains the existing site defaults and legacy guarded
backfills. Its insertion conditions are intentionally unchanged for existing
installations; it is not a generic, brand-free starter kit. Replacing those
defaults requires a separate content and installation policy.

Tests use isolated in-memory SQLite databases to cover fresh installations,
upgrades, extension enablement and transaction rollback.

Content imports use `content_import_commits` to coordinate SQLite commits with
staged files under the configured uploads directory. Database initialization,
including initialization triggered by an upload request, recovers interrupted
imports by restoring their backups unless the
database commit was recorded. Committed imports retain their files and finish
cleanup. Keep the database and uploads directory together when restoring a
backup; filesystem permissions or storage loss can still require intervention.
