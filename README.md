# Contact Book 2.0

A secure, collaborative contact manager built with Next.js, TypeScript, PostgreSQL, Drizzle ORM, and Neon Managed Better Auth. Organize people, companies, groups, favorites, notes, birthdays, and reminders; share individual contacts or groups with registered members; and import or export CSV and vCard files.

> **Data note:** The included PostgreSQL migration preserves existing Contact Book member profile rows and ownership IDs while moving member identity/session authority to Neon Managed Better Auth. It removes local credential/session tables. The original JSON-backed Express app's JSON files are not imported by these migrations; migrate those separately before deleting any legacy backups.

## Highlights

- Member registration and sign-in through Neon Managed Better Auth using email/password only; the same-origin proxy allows only required email/password/session operations and rejects social and email-verification endpoints.
- Email verification and Google/social sign-in are not part of this flow.
- Existing local profile and ownership records are linked to Neon identities by a separate mapping table; existing local member IDs remain stable.
- Separate environment-configured administrator login and database-backed admin sessions.
- Contact, company, group, favorite, private/shared note, and preference management.
- Viewer/editor sharing for contacts and groups, invitations for registered members, and audit activity.
- Birthday dashboards and configurable in-app reminder days using each member's timezone.
- CSV and vCard import with field mapping, validation, duplicate review, and company checks; filtered CSV/vCard export.
- Optional private S3-compatible profile/contact images. New uploads are limited to 2 MB, validated and re-encoded as WebP, stored under random object keys, and served only through authorized app routes.
- Centralized Free plan quotas and per-member usage views, with server-side enforcement on member and admin resource creation, sharing invitations, and successful imports.
- Plus and Pro pricing presentation marked Coming Soon; no final prices, checkout, payment provider, or paid-plan activation are enabled.
- Server-side ownership checks, atomic quota checks, structured quota errors, bounded import/image requests, and paginated member/admin views.

## Requirements

- Node.js 20.19 or newer and npm.
- PostgreSQL 14+ or Neon PostgreSQL. The runtime uses `pg` with Drizzle’s `node-postgres` adapter.
- A Neon Managed Auth endpoint configured for email/password with email verification disabled and social/Google providers disabled.

## Local setup

1. Install dependencies and prepare environment variables:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Edit `.env.local`:

   - Set `DATABASE_URL` to the direct PostgreSQL/Neon connection string for migrations. Optionally set `DATABASE_URL_POOLED` for pooled runtime queries. Both URLs should include `sslmode=verify-full` (Neon URLs also normally include `channel_binding=require`). The application normalizes the legacy strict aliases `prefer`, `require`, and `verify-ca` to `verify-full`; update the deployment environment variables as well so logs and external tooling use the explicit mode. Keep both server-side; never prefix them with `NEXT_PUBLIC_`.
   - Set `NEON_AUTH_BASE_URL` to the auth endpoint copied from Neon. Configure email/password sign-in only, leave email verification disabled, and do not enable Google/social providers for this app flow.
   - Generate `AUTH_SECRET` with `openssl rand -base64 32`. This same variable signs the Neon Auth SDK cookie; do not add a duplicate `NEON_AUTH_COOKIE_SECRET`.
   - Set `NEXT_PUBLIC_APP_URL` to the canonical app origin (for local development, `http://localhost:3000`).
   - Configure the separate administrator credentials as described below, or leave those values unset to disable administrator login.
   - Optionally set all four S3 values (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET`) to enable image uploads. Set `AWS_ENDPOINT_URL_S3` only for an S3-compatible custom endpoint. The bucket should remain private; the app proxies image reads after checking the member/admin session.

3. Apply the included migrations:

   ```bash
   npm run db:migrate
   ```

   Back up the database before migrating. The migration keeps local member/profile IDs and related ownership data, adds identity mappings/tombstones and image-key columns, and removes the old local Better Auth account/session tables. It does not migrate unrelated JSON files from the original Express app. `npm run db:generate` creates a migration after schema changes; review generated SQL before applying it.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Visit <http://localhost:3000>.

## Administrator setup

The application administrator is intentionally separate from Neon Managed Auth member accounts. Set these server-only variables:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD` (12–128 characters)
- `ADMIN_SESSION_SECRET` (a separate random value of at least 32 characters, for example from `openssl rand -base64 32`)

Do not commit `.env.local` or share these values. Sign in at `/admin/login`. Rotating the session secret invalidates current admin sessions.

For a legacy PostgreSQL profile without an identity mapping, use **Create or link account** with the profile’s existing email; the app will keep its local member ID and ownership data. Unverified public registration cannot claim an existing profile by email alone. If multiple local profiles normalize to the same email, reconcile those duplicates before provisioning; the app fails closed rather than choosing one. If the email already has a separate Neon identity, it must be linked through a reviewed Neon migration process rather than by email matching. Neon identity creation and the local PostgreSQL mapping cannot share one transaction: if Neon succeeds but the local transaction fails, the API reports the Neon identity ID and instructs the administrator not to retry until it is reconciled. The generated password is returned only after the local mapping commits. The app administrator cannot inspect or reset member credentials, revoke Neon sessions, or delete a Neon identity. Suspending a member blocks Contact Book access locally; deleting a member from the app removes its Contact Book profile/data and writes a tombstone, but the Neon identity must also be deleted in the Neon console if it should no longer exist. A member can delete their own identity from Settings → Security after confirming their current password.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run typecheck` | Run TypeScript checks |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit tests with Vitest |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run build` | Create a production build |
| `npm run start` | Serve a production build |
| `npm run db:generate` | Generate Drizzle migrations from schema changes |
| `npm run db:migrate` | Apply pending Drizzle migrations |
| `npm run db:studio` | Open Drizzle Studio |

For browser tests, install Playwright's Chromium browser if it is not already present:

```bash
npx playwright install chromium
```

Public landing and authentication-page smoke tests do not create accounts. Authenticated flows require configured Neon Auth and a database, and should be exercised against non-production services.

## Plans and usage

Every existing Contact Book PostgreSQL member and every new member starts on **Free**. The additive subscription migration gives existing platform accounts Free without importing users or contacts from the original JSON-backed app.

The Free plan includes:

| Resource | Limit |
| --- | ---: |
| Member-owned contacts | 100 |
| Groups | 5 |
| Companies | 10 |
| Active sharing relationships | 20 |
| Outgoing pending invitations | 10 |
| Successful CSV imports | 3 per UTC calendar month |
| Successful vCard imports | 3 per UTC calendar month |
| Image upload | 2 MB per image |
| Member profile photo | One photo slot; replacing it is allowed |

Contact pictures, notes, search and filtering, exports, and birthday reminders remain available on Free. A contact can have its own photo; there is no separate contact-photo count quota. New image uploads are decoded and validated as JPEG, PNG, or WebP on the server, normalized to WebP, and stored in the existing private S3-compatible storage. PostgreSQL stores object keys/metadata, not image bytes.

Usage is calculated from current owned contact, group, and company rows; active shares are outgoing contact and group share rows owned by the member; pending invitations are outgoing invitations with `pending` status. CSV and vCard counters count one event for a batch only when at least one contact is committed successfully. Preview requests, invalid/failed requests, and duplicate-only/empty batches do not count. Monthly counters use UTC calendar months and reset at 00:00 UTC on the first day of the next month. A successful import, its contacts, and its usage event commit together.

Quota checks run on the server. Creation and import checks lock the member profile row inside the same database transaction before counting and writing, so concurrent requests cannot spend the same remaining capacity. Admin-created contacts, groups, and companies use the target member’s limits too. Reaching a limit blocks only new creation/acceptance that would exceed that limit; existing records can still be viewed, edited, exported, or deleted, and existing sharing relationships/invitations can still be edited, cancelled, or revoked. Quota failures return `code: "QUOTA_EXCEEDED"` and usage details.

Plus and Pro are displayed as **Coming Soon**. Their final prices and quotas have not been set; any future quota ideas are indicative only. Neither members nor admins can activate paid plans, and there is no checkout or payment processing. Admins can review platform/member usage and can reset an account to Free with an audit record.

## Import and export notes

CSV imports support mapping detected columns to contact fields, including labels; labels can be separated by commas, semicolons, pipes, or newlines. The import preview reports parse and validation issues before confirmation. vCard imports support common vCard 3.0/4.0 fields. Import files are limited in the UI to 5 MB and API request bodies are bounded. CSV and vCard exports can be filtered to the current view; private notes are never exported.

## Security and deployment checklist

- Use a production PostgreSQL/Neon database, apply migrations, and confirm backups and restore procedures.
- Set `NEON_AUTH_BASE_URL` and a unique 32+ character `AUTH_SECRET`; configure email/password only, without email verification or social providers.
- Set a distinct `ADMIN_SESSION_SECRET` and strong administrator password. Admin sessions are not Neon member sessions.
- Configure canonical HTTPS `NEXT_PUBLIC_APP_URL`; do not expose server secrets to the client. On Vercel, an unset or insecure value falls back to Vercel’s HTTPS production/preview origin; set the canonical value explicitly when using a custom domain.
- Use HTTPS in production. Production cookies are marked secure; configure the hosting proxy to preserve the correct host/protocol headers.
- Keep S3 buckets private and restrict credentials to the single configured bucket. Uploaded content is decoded and normalized server-side.
- Review member/admin permissions and sharing behavior before inviting users. Admin access is intentionally separate from member roles.
- Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build` in CI. Review dependency advisories with `npm audit` and keep dependencies updated.
- Treat imported contact data as sensitive personal information. Restrict database, log, backup, and export access accordingly.

See [`docs/architecture.md`](docs/architecture.md) for the authentication boundary, member-ID mapping, and data model.
