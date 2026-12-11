<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project overview

Contact Book 2.0 is a Next.js App Router application with a single PostgreSQL (Drizzle) schema and the existing S3-compatible private image storage. Member authentication is native email/password auth via `/api/auth/*`; the admin console has its own session cookie and never impersonates a member.

- Password hashing, setup tokens, and session JWT helpers: `src/lib/auth.ts`
- Database-backed member sessions: `src/lib/member-session.ts`
- Same-origin auth mutation checks: `src/lib/auth-request.ts`
- Brand assets and reusable logo: `src/components/brand/logo.tsx`, `public/logo-*.svg`
- Design tokens and shared primitives: `src/app/globals.css`, `src/components/ui/*`
- Plan catalog and limits: `src/lib/subscriptions/plans.ts`
- Usage calculation: `src/lib/subscriptions/usage.ts`
- Atomic quota checks: `src/lib/subscriptions/quota.ts`
- Subscription documentation: `README.md` and `docs/architecture.md`

## Commands

```bash
npm run dev        # local development on :3000
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm test           # Vitest unit/integration tests
npm run test:e2e   # Playwright (run `npx playwright install chromium` once)
npm run build      # production build
```

## Guardrails

- Passwords are bcrypt hashes only. Never log, return, or store plaintext passwords. Admin provisioning and resets return a one-time setup link; only the token hash is persisted.
- Member JWTs name a `member_sessions` row and `session_version`. Password changes, credential resets, and status changes must increment the version and delete active session rows.
- Enforce quotas on the server in the same transaction as resource creation. Never trust a plan or owner supplied by the client.
- Keep Free limits centralized in `FREE_PLAN_LIMITS`; paid tiers are presentation-only Coming Soon metadata and must not be purchasable or enforceable.
- Preserve member ownership on admin-created resources and audit sensitive admin actions.
- Validate image bytes and MIME type, cap uploads at 2 MB, use random object keys, and store only keys/metadata in PostgreSQL.
- Use npm with `package-lock.json`; update `package.json` and the lockfile in the same change whenever dependencies change.
- The database runtime is `pg` with `drizzle-orm/node-postgres`; keep `pg` in `dependencies` and `@types/pg` in `devDependencies`.
