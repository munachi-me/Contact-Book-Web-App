# Contact Book 2.0 architecture

## Repository audit and replacement rationale

The original repository was a small Express application with static HTML/CSS and browser-side JavaScript. Its visible features were registration/login, basic contacts, light/dark mode, and a security-question password reset. Data lived in JSON files and authentication mutated a JSON `isLogin` flag. Those legacy JSON files are not imported by the PostgreSQL migrations; preserve/back them up separately if they contain data that must be retained.

The replacement uses relational PostgreSQL records and session-derived identity. Existing Contact Book PostgreSQL profile IDs remain stable, so their contacts, companies, groups, notes, shares, and other owner/recipient foreign keys remain intact when a Neon identity uses a different ID.

## Replacement architecture

- Next.js App Router with TypeScript, React Server Components by default, Tailwind CSS v4, and reusable UI primitives.
- Neon PostgreSQL and Drizzle ORM, with explicit relational ownership, foreign keys, and migrations.
- Neon Managed Better Auth (`@neon/auth`) as the only member identity/session authority. Configure email/password only, with email verification disabled and no Google/social provider. Member auth data lives in Neon’s `neon_auth` schema.
- The application’s local `user` table remains the Contact Book profile/preferences/status mirror. `member_auth_identities` maps a Neon auth user ID to the stable local member ID without rewriting ownership foreign keys. Existing legacy profiles are explicitly linked by the administrator when provisioning the Neon account; unverified self-registration is never allowed to claim a profile by email alone. Managed Auth name/email changes are synchronized into the linked local mirror.
- A separate environment-configured administrator identity and independent, database-backed signed HTTP-only admin session. It never relies on a member session or stores administrator credentials in a browser bundle.
- Zod validation at API boundaries; server-side session-derived member IDs; ownership and active-share checks in the data layer; admin operations guarded and audited on the server.
- Same-origin `/api/auth/*` proxy for browser auth operations. Its server-side allowlist exposes only the email/password and required session/account operations; social, OTP, magic-link, verification, and Neon admin endpoints are not proxied. Server-only Neon endpoint and cookie-signing values; `AUTH_SECRET` is the cookie secret and is not duplicated as another environment variable.
- Optional private S3-compatible image storage. Uploads are bounded, decoded and re-encoded by Sharp, stored without public ACLs, and served through session-authorized app routes.

## Data boundaries

Member resources carry an explicit `owner_id`/`ownerId`. Contact phones, emails, addresses, social links, labels, and notes are normalized into child tables. Group membership uses a composite primary key. Shares and invitations are explicit relational records with viewer/editor permissions. Member activity and administrator audit data are separate. The admin principal is not a row in the member table. `deleted_member_auth_users` tombstones prevent stale Neon sessions from recreating a profile after Contact Book data deletion.

## Authentication, account settings, and administrator boundaries

Members register and sign in using Neon Managed Better Auth email/password operations. No verification or recovery email flow is configured. Password changes and current-user deletion use Managed Auth APIs; deleting one's own account also writes a local tombstone, removes the Contact Book profile/owned rows, and best-effort deletes private image objects. The profile mirror retains local-only preferences, timezone, status, and avatar key.

The separate app administrator password is configured as `ADMIN_PASSWORD` and compared in constant time. A persistent rate limit is keyed using an HMAC of the submitted username and client address. Admin sessions use a distinct `ADMIN_SESSION_SECRET`, opaque random bearer token, HMAC signature, database hash, HTTP-only cookie, eight-hour expiration, and explicit revocation on logout.

An app admin can create a Neon member identity through Neon’s email sign-up endpoint without forwarding the new member’s session cookie into the admin browser. The local profile, identity mapping, preferences, and audit event commit together; the generated password is displayed once only after that local transaction succeeds. Neon creation and PostgreSQL cannot share one transaction, so a provider-success/local-failure is reported with the Neon identity ID and must be reconciled before another attempt. Because the app administrator is not a Neon Auth admin-role session, it cannot reset member credentials, revoke Neon sessions, or remove a Neon identity through the Managed Auth admin plugin. Suspension blocks Contact Book access locally but leaves the Neon session in Neon. Admin profile deletion preserves an identity tombstone and removes local owned data; the Neon identity itself must separately be deleted in Neon if required. The unauthenticated member self-delete operation does remove that member’s Neon identity.

## Subscription and quota enforcement

The local `user.subscription_plan` column is the account’s plan reference and defaults to `free`. The additive subscription/usage migration explicitly backfills every existing Contact Book PostgreSQL profile to Free; it does not read or import original-app JSON users or contacts. The single `src/lib/subscriptions/plans.ts` catalog defines Free quotas and the plan/pricing metadata used by server checks and member/admin views. Free has 100 contacts, 5 groups, 10 companies, 20 outgoing active sharing relationships, 10 outgoing pending invitations, 3 successful CSV imports per UTC calendar month, 3 successful vCard imports per UTC calendar month, 2 MB per image upload, and one replaceable member profile photo. Contact photos, notes, search/filtering, exports, and birthday reminders are included. There is no separate contact-photo count quota.

Quota-sensitive writes lock the target member’s `user` row with `SELECT ... FOR UPDATE` in the same Postgres transaction before counting and inserting. The lock serializes concurrent contact, group, and company creation, imports, outgoing invitation creation, and invitation acceptance that activates a share. Admin resource creation applies the same checks to the affected member. Editing/deleting existing resources and managing existing invitations/shares do not consume new-resource capacity. On import, only a transaction that inserts one or more contacts writes a `contact_import_events` row; contacts, the event, and the activity log commit atomically. Failed, preview-only, and empty/duplicate-only imports do not count. A stable `QUOTA_EXCEEDED` response includes the resource, current usage, limit, requested amount, and UTC reset time for monthly import limits.

Plus and Pro are presentation-only Coming Soon tiers. No final price or paid quota is stored or represented as a commitment; the admin console does not assign paid plans and member pages do not offer activation. There is no payment provider or checkout endpoint. Admins can inspect plan distribution and usage, and a separately audited operation may reset a future non-Free plan to Free. When paid billing is considered later, integrate provider-verified entitlements and reviewed quotas before exposing activation; do not trust a client-supplied plan value.

## Image storage and quotas

Profile and contact images continue to use the existing private S3-compatible bucket. The server bounds uploads at 2 MB, verifies decoded JPEG/PNG/WebP content with Sharp rather than trusting the supplied MIME type, limits decoded dimensions, normalizes new objects to WebP, and uses random object keys. Only image keys/metadata are stored in PostgreSQL. Replacement and deletion operations lock the relevant profile/contact row while swapping its key, then best-effort delete the previous S3 object; failed database writes clean up the newly written object. A profile has one image-key slot, so replacement does not create a second profile photo. Existing objects created under the previous stored-size cap remain readable.
