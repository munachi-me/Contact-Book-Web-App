# Contact Book 2.0 architecture

## Repository audit and replacement rationale

The original repository was a small Express application with static HTML/CSS and browser-side JavaScript. Its visible features were registration/login, basic contacts, light/dark mode, and a security-question password reset. Data lived in JSON files and authentication mutated a JSON `isLogin` flag. Those legacy JSON files are not imported by the PostgreSQL migrations; preserve/back them up separately if they contain data that must be retained.

The replacement uses relational PostgreSQL records and session-derived identity. Existing Contact Book PostgreSQL profile IDs remain stable, so their contacts, companies, groups, notes, shares, and other owner/recipient foreign keys remain intact.

## Replacement architecture

- Next.js App Router with TypeScript, React Server Components by default, Tailwind CSS v4, and reusable UI primitives.
- Neon PostgreSQL and Drizzle ORM, with explicit relational ownership, foreign keys, and migrations.
- Native email/password authentication inside the Next.js server. Passwords are bcrypt-hashed in the application database; no external auth service, social provider, verification email, or recovery-email flow is used.
- Member sessions are signed JWTs (`jose`, HS256) carried in the HTTP-only `contact_book_member_session` cookie. Each JWT names a database `member_sessions` row and a `session_version`; rotating the version or deleting the row revokes access immediately. Sessions expire after seven days.
- The application’s `user` table stores the profile, preferences, status, password hash, credential-setup token hash, and session version. Existing legacy profiles keep their stable member ID and ownership data.
- A separate environment-configured administrator identity and independent, database-backed signed HTTP-only admin session. It never relies on a member session or stores administrator credentials in a browser bundle.
- Zod validation at API boundaries; server-side session-derived member IDs; ownership and active-share checks in the data layer; admin operations guarded and audited on the server.
- Same-origin `/api/auth/register`, `/login`, `/logout`, `/me`, and `/setup` routes. Cross-origin mutation requests are rejected. `AUTH_SECRET` is server-only and also keys HMAC digests for the persistent login rate limiter.
- Optional private S3-compatible image storage. Uploads are bounded, decoded and re-encoded by Sharp, stored without public ACLs, and served through session-authorized app routes.

## Data boundaries

Member resources carry an explicit `owner_id`/`ownerId`. Contact phones, emails, addresses, social links, labels, and notes are normalized into child tables. Group membership uses a composite primary key. Shares and invitations are explicit relational records with viewer/editor permissions. Member activity and administrator audit data are separate. The admin principal is not a row in the member table. Deleting a member cascades to their profile, credential, session, preference, contact, group, company, note, share, invitation, import, and activity records; private image objects are deleted separately after the database commit.

## Authentication, account settings, and administrator boundaries

Members register with name, email, and a password of at least 12 characters. Registration creates an active Free account immediately; there is no email verification step. Sign-in compares the supplied password with a bcrypt hash using a dummy hash for unknown emails so response timing and error text do not reveal account existence. Successful sign-in updates `last_active_at` and creates a database-backed JWT session.

Password changes require the current password, replace the bcrypt hash, increment `session_version`, delete all existing member session rows, write an activity event, and issue a fresh session. Account deletion requires the current password, removes the member and all cascaded data, revokes the session cookie, and best-effort deletes private image objects. A member who is locked out asks an administrator for a one-time setup link.

Administrators can create a native account or provision an existing legacy profile. The app checks for an existing normalized email; if one profile matches, its stable ID and ownership data are preserved and no duplicate profile is created. Ambiguous normalized matches fail closed. Provisioning stores only a random setup-token hash with a 24-hour expiry, clears any existing password hash, marks `requires_credential_setup`, increments `session_version`, and deletes existing sessions. The administrator receives the plaintext one-time link exactly once. The member chooses their own password at `/setup-password`; the token is consumed atomically, all previous sessions are revoked, and a new session is issued. Administrators never see or recover an existing password.

The separate app administrator password is configured as `ADMIN_PASSWORD` and compared in constant time. A persistent rate limit is keyed using an HMAC of the submitted username and client address. Admin sessions use a distinct `ADMIN_SESSION_SECRET`, opaque random bearer token, HMAC signature, database hash, HTTP-only cookie, eight-hour expiration, and explicit revocation on logout. Admin status changes increment `session_version` and delete member sessions, so suspension takes effect immediately. Admin credential resets and deletions are recorded in `admin_audit_logs` without setup tokens or password material.

## Subscription and quota enforcement

The local `user.subscription_plan` column is the account’s plan reference and defaults to `free`. The additive subscription migration backfills every existing Contact Book PostgreSQL profile to Free and adds the `plans` and `platform_settings` tables; it does not import original-app JSON users or contacts.

Plan definitions are database-backed. `src/lib/subscriptions/plans.ts` remains the typed fallback and shared contract, while `src/lib/subscriptions/plan-service.ts` loads the live `plans` row, merges it over the fallback for forward compatibility, and supplies definitions to member pages, admin pages, registration, image uploads, and quota checks. `platform_settings` stores registration/maintenance switches, support email, and the global image ceiling. New registrations are pinned to Free; paid plans are never auto-assigned. Administrators edit both through **Admin → Plans** and **Admin → Settings**, and every change is audited.

The seeded Free plan has 100 contacts, 5 groups, 10 companies, 20 outgoing active sharing relationships, 10 outgoing pending invitations, 3 successful CSV imports per UTC calendar month, 3 successful vCard imports per UTC calendar month, 2 MB per image upload, and one replaceable member profile photo. Contact photos, notes, search/filtering, exports, and birthday reminders are included. There is no separate contact-photo count quota.

Quota-sensitive writes lock the target member’s `user` row with `SELECT ... FOR UPDATE` in the same Postgres transaction before counting and inserting. The lock serializes concurrent contact, group, and company creation, imports, outgoing invitation creation, and invitation acceptance that activates a share. Admin resource creation applies the same checks to the affected member. Editing/deleting existing resources and managing existing invitations/shares do not consume new-resource capacity. On import, only a transaction that inserts one or more contacts writes a `contact_import_events` row; contacts, the event, and the activity log commit atomically. Failed, preview-only, and empty/duplicate-only imports do not count. A stable `QUOTA_EXCEEDED` response includes the resource, current usage, limit, requested amount, and UTC reset time for monthly import limits.

Plus and Pro are seeded as Coming Soon tiers. Their prices are not set, their stored quotas are labelled indicative, and `purchaseAvailable` is always false. There is no payment provider or checkout endpoint. An administrator can apply an explicit manual entitlement override from a member workspace; the API requires `override: true`, a reason, an active and assignable plan, and writes the change to `admin_audit_logs`. Member pages never offer activation, and no endpoint trusts a client-supplied plan value. When billing is added later, integrate provider-verified entitlements and reviewed quotas before changing the member plan.

## Image storage and quotas

Profile and contact images continue to use the existing private S3-compatible bucket. The server bounds uploads by the lower of the member’s plan image limit and the global platform ceiling, verifies decoded JPEG/PNG/WebP content with Sharp rather than trusting the supplied MIME type, limits decoded dimensions, normalizes new objects to WebP, and uses random object keys. Only image keys/metadata are stored in PostgreSQL. Replacement and deletion operations lock the relevant profile/contact row while swapping its key, then best-effort delete the previous S3 object; failed database writes clean up the newly written object. A profile has one image-key slot, so replacement does not create a second profile photo. Existing objects created under the previous stored-size cap remain readable.
