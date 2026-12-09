# SQLite to Supabase PostgreSQL Migration Plan

## Current state

- Application: Next.js 15 + TypeScript.
- ORM: Prisma 6.
- Database provider: SQLite.
- Local database: `prisma/dev.db`.
- Prisma models: `KnowledgeItem`, `OnboardingTask`, `Activity`, and `TeamMessage`.
- Existing Prisma migrations: initial schema plus shared team chat.
- Seed command: `npm run db:seed`.

## Target state

- Supabase PostgreSQL is the application database.
- Prisma remains the data-access layer.
- Runtime connections use the Supabase pooled connection string.
- Prisma migrations use the Supabase direct connection string.
- Local development and deployment use environment variables; credentials are not committed.

## Current Supabase starting state

- No SQLite rows were migrated to Supabase.
- `User` contains the two initial accounts: employee and manager.
- `AuthSession` is empty until a user signs in.
- `KnowledgeItem`, `OnboardingTask`, `Activity`, and `TeamMessage` contain zero rows.
- The empty future-feature tables remain in the schema so the current application structure stays compatible.
- New signups are assigned the default employee role by the server; manager roles are assigned from the database/admin flow.

## Phased execution

### Phase 0 — Safety and baseline

1. Rotate any credentials exposed in `.env`, especially API keys, passwords, and auth secrets.
2. Confirm `.env` is ignored by Git and `.env.example` contains placeholders only.
3. Record the current Git status and establish a rollback point.
4. Run the existing build and application checks.
5. Export or preserve a copy of the SQLite data before making schema changes.

**Gate:** We can reproduce the current application and have a recoverable SQLite copy.

### Phase 1 — Prepare Supabase

1. Create or select a Supabase project and choose its region.
2. Obtain two connection strings from Supabase:
   - pooled connection for application runtime;
   - direct connection for Prisma migrations and administrative operations.
3. Decide whether existing demo data should be migrated or recreated from the seed script.
4. Store the values only in local/deployment secret stores.

**Gate:** Supabase is reachable and the connection details are available without committing secrets.

### Phase 2 — Convert Prisma from SQLite to PostgreSQL

1. Change the Prisma datasource provider from `sqlite` to `postgresql`.
2. Configure `DATABASE_URL` and a separate direct migration URL.
3. Review the generated PostgreSQL schema for type, index, default, relation, and timestamp compatibility.
4. Create a PostgreSQL migration history appropriate for the new database.
5. Regenerate the Prisma client.

**Gate:** Prisma can connect to Supabase and create the complete schema successfully.

### Phase 3 — Migrate data

1. Choose one path:
   - **Demo-only data:** apply the schema and run the existing seed script.
   - **Preserve current data:** export SQLite rows, transform any SQLite-specific values, and import them into PostgreSQL.
2. Validate row counts for every model.
3. Validate relationships between tasks and activities, timestamps, IDs, and chat messages.
4. Ensure the import is repeatable or safely rollbackable.

**Gate:** Supabase contains the intended data and passes integrity checks.

### Phase 4 — Application configuration and verification

1. Update local environment variables to point to Supabase.
2. Exercise all Prisma-backed API routes: knowledge, tasks, activity, orchestration, search, and chat.
3. Verify writes, updates, deletes/set-null behavior, ordering, and concurrent requests.
4. Run build, tests, lint/type checks, and a clean-start smoke test.
5. Update README and setup instructions to describe Supabase/PostgreSQL instead of SQLite.

**Gate:** The application behaves the same against Supabase as it did against SQLite.

### Phase 5 — Deployment and cleanup

1. Add Supabase secrets to the deployment environment.
2. Run migrations through the approved deployment process.
3. Deploy and monitor database/application logs.
4. Keep the SQLite backup until the migration is accepted.
5. Remove obsolete SQLite-specific instructions only after successful verification.

## Decisions to confirm before execution

1. Should the existing demo rows be preserved, or should Supabase start with a fresh seeded database?
2. Is there already a Supabase project, or should one be created?
3. Where will the application be deployed, if known? This determines how secrets and migrations are supplied.

## Important security note

The current `.env` contains credentials that were displayed during inspection. Treat them as compromised: rotate them before using this repository or Supabase in any shared environment.
