# Contact Book 2.0

A secure, collaborative contact manager built with Next.js, TypeScript, PostgreSQL, Drizzle ORM, and native email/password authentication. Organize people, companies, groups, favorites, notes, birthdays, and reminders; share individual contacts or groups with registered members; and import or export CSV and vCard files.

> **Data note:** The included PostgreSQL migrations preserve existing Contact Book profile rows and ownership IDs. The native-auth migration adds bcrypt password hashes, database-backed session records, login-rate-limit state, and one-time credential setup tokens, and drops the previous Neon auth mapping/tombstone tables. Existing profiles receive `requires_credential_setup = true`; an administrator issues a one-time setup link before those members can sign in. The original JSON-backed Express app's JSON files are not imported by these migrations; migrate those separately before deleting any legacy backups.

## Highlights

- Native member registration and sign-in using email/password only. Passwords are hashed with bcrypt; seven-day sessions are signed with `jose` and backed by revocable database rows.
- Email verification and Google/social sign-in are not part of this flow.
- Existing local profile IDs and ownership records remain stable. Administrators can provision a native account for a legacy profile without creating a duplicate profile.
- Separate environment-configured administrator login and database-backed admin sessions.
- Contact, company, group, favorite, private/shared note, and preference management.
- Viewer/editor sharing for contacts and groups, invitations for registered members, and audit activity.
- Birthday dashboards and configurable in-app reminder days using each member's timezone.
- CSV and vCard import with field mapping, validation, duplicate review, and company checks; filtered CSV/vCard export.
- Optional private S3-compatible profile/contact images. New uploads are limited to 2 MB, validated and re-encoded as WebP, stored under random object keys, and served only through authorized app routes.
- Relationship timeline per contact, personal follow-up reminders, duplicate review with safe merge and seven-day undo, saved contact views, custom fields, advanced search, and full JSON backup/restore.
- Optional sharing expiry for contact/group shares and invitations; expired access is excluded from access checks and usage.
- Centralized Free plan quotas and per-member usage views, with server-side enforcement on member and admin resource creation, sharing invitations, and successful imports.
- Plus and Pro pricing presentation marked Coming Soon; no final prices, checkout, payment provider, or paid-plan activation are enabled.
- Server-side ownership checks, atomic quota checks, structured quota errors, bounded import/image requests, and paginated member/admin views.

## Requirements

- Node.js 20.19 or newer and npm.
- PostgreSQL 14+ or Neon PostgreSQL. The runtime uses `pg` with Drizzle’s `node-postgres` adapter. Member authentication is handled inside the application; no external auth service is required.

## Local setup

1. Install dependencies and prepare environment variables:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Edit `.env.local`:

   - Set `DATABASE_URL` to the direct PostgreSQL/Neon connection string for migrations. Optionally set `DATABASE_URL_POOLED` for pooled runtime queries. Both URLs should include `sslmode=verify-full` (Neon URLs also normally include `channel_binding=require`). The application normalizes the legacy strict aliases `prefer`, `require`, and `verify-ca` to `verify-full`; update the deployment environment variables as well so logs and external tooling use the explicit mode. Keep both server-side; never prefix them with `NEXT_PUBLIC_`.
   - Generate `AUTH_SECRET` with `openssl rand -base64 32`. This native member-session secret signs member JWTs and keys login-rate-limit digests. Rotating it signs every member out.
   - Set `NEXT_PUBLIC_APP_URL` to the canonical app origin (for local development, `http://localhost:3000`).
   - Configure the separate administrator credentials as described below, or leave those values unset to disable administrator login.
   - Optionally set all four S3 values (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET`) to enable image uploads. Set `AWS_ENDPOINT_URL_S3` only for an S3-compatible custom endpoint. The bucket should remain private; the app proxies image reads after checking the member/admin session.

3. Apply the included migrations:

   ```bash
   npm run db:migrate
   ```

   Back up the database before migrating. The migrations keep profile IDs and ownership data, add subscription/quota records, image keys, native credential/session tables, and remove the obsolete Neon auth mapping tables. The native-auth migration deliberately leaves existing members in credential-setup-required state rather than inventing passwords. It does not migrate unrelated JSON files from the original Express app. `npm run db:generate` creates a migration after schema changes; review generated SQL before applying it.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Visit <http://localhost:3000>.

## Administrator setup

The application administrator is intentionally separate from member accounts. Set these server-only variables:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD` (12–128 characters)
- `ADMIN_SESSION_SECRET` (a separate random value of at least 32 characters, for example from `openssl rand -base64 32`)

Do not commit `.env.local` or share these values. Sign in at `/admin/login`. Rotating the session secret invalidates current admin sessions.

Administrators can create a native member account or provision an existing legacy profile by email. When a legacy profile already exists, its stable member ID and ownership data are preserved; the app does not create a second profile. The administrator receives a one-time setup link, not a password. The link expires after 24 hours, works once, and lets the member choose their own password. Passwords are bcrypt-hashed and cannot be viewed or recovered by administrators. Suspending a member blocks sign-in and revokes their active member sessions immediately. Deleting a member removes the profile, credentials, sessions, and owned data in one operation. Members can change their own password or delete their account from Settings → Security after confirming their current password.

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

Public landing and authentication-page smoke tests do not create accounts. Authenticated flows require a configured database and `AUTH_SECRET`, and should be exercised against non-production services.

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

Plan definitions are stored in the PostgreSQL `plans` table. The checked-in defaults are seeded by migration `0004`; administrators can review and edit every quota and feature at **Admin → Plans**. The `src/lib/subscriptions/plans.ts` module remains the typed fallback and shared contract for plan IDs, limits, features, and structured quota errors. Platform settings such as registration open/closed, maintenance mode, support email, and the global image ceiling are stored in `platform_settings` and edited at **Admin → Settings**. New registrations always receive Free; paid plans are never auto-assigned.

Plus and Pro are displayed as **Coming Soon**. Their final prices have not been set; their stored quotas are clearly labelled indicative. There is no checkout, payment provider, invoice, or fake subscription record. An administrator may apply a manual entitlement override to a specific member from that member's workspace. Overrides require a reason, are labelled as overrides, and are written to `admin_audit_logs`. No member or client request can activate a paid plan, and the API always returns `purchaseAvailable: false`.

When payment integration is added later, keep plan definitions and entitlement checks server-side, verify entitlements from the payment provider, and write subscription history before changing `user.subscription_plan`. Do not trust a plan value supplied by a browser.

## Relationship workspace and data tools

Contact profiles now include a relationship timeline and personal follow-up reminders. Timeline entries can be private to their creator or shared with people who have access. Reminders are in-app only: due reminders generate notifications when the member opens the app; there is no email, push, or background delivery service.

Duplicate review compares normalized emails, phones, names, companies, and birthdays. A similar name alone is never suggested. Members can dismiss a pair, merge two contacts with field-level choices, and undo a merge for seven days. Merging combines contact details, notes, timeline entries, reminders, groups, labels, shares, and custom-field values; the original records are snapshotted before deletion.

Custom fields are member-defined structured values (text, number, date, dropdown, checkbox, URL) validated against the owner's definitions. They appear on contact forms and detail pages, are included in CSV export, are auto-mapped during CSV import when a header matches the field label or key, and are included in full backups.

Saved views store a named filter set for the contact directory. Search covers names, phones, emails, companies, labels, groups, notes, and custom-field values. Additional filters cover birthday month, missing details, pending follow-ups, and recent updates.

Sharing expiry is optional on contact/group invitations. Expired shares no longer grant access and are excluded from active-sharing and pending-invitation usage.

Birthdays can be stored without a birth year. Month-day values are normalized internally while the UI hides the year, CSV export writes `MM-DD`, and vCard export writes `BDAY:--MMDD`.

Full JSON backup includes contacts, groups, companies, labels, custom-field definitions/values, and notes (including the owner's private notes). Restore previews duplicate skips and quota impact before writing. See `docs/phase-2-features.md` for the complete feature and migration notes.

## Import and export notes

CSV imports support mapping detected columns to contact fields, including labels and custom fields; labels can be separated by commas, semicolons, pipes, or newlines. The import preview reports parse and validation issues before confirmation. vCard imports support common vCard 3.0/4.0 fields. Import files are limited in the UI to 5 MB and API request bodies are bounded. Import history records the filename, imported count, invalid count, and skipped duplicate count.

CSV and vCard exports can be filtered to the current view; private notes are never exported. CSV export includes one column per custom field and writes month-day birthdays without a year. Full JSON backup is separate from CSV/vCard export and does include the owner's private notes because it is a personal restore file.

## Security and deployment checklist

- Use a production PostgreSQL/Neon database, apply migrations, and confirm backups and restore procedures.
- Set a unique 32+ character `AUTH_SECRET`; member sign-in is email/password only, without email verification or social providers.
- Set a distinct `ADMIN_SESSION_SECRET` and strong administrator password. Admin sessions are separate from member sessions.
- Configure canonical HTTPS `NEXT_PUBLIC_APP_URL`; do not expose server secrets to the client. On Vercel, an unset or insecure value falls back to Vercel’s HTTPS production/preview origin; set the canonical value explicitly when using a custom domain.
- Use HTTPS in production. Production cookies are marked secure; configure the hosting proxy to preserve the correct host/protocol headers.
- Keep S3 buckets private and restrict credentials to the single configured bucket. Uploaded content is decoded and normalized server-side.
- Review member/admin permissions and sharing behavior before inviting users. Admin access is intentionally separate from member roles.
- Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build` in CI. Review dependency advisories with `npm audit` and keep dependencies updated.
- Treat imported contact data as sensitive personal information. Restrict database, log, backup, and export access accordingly.

See [`docs/architecture.md`](docs/architecture.md) for the authentication boundary, member-ID mapping, and data model.
