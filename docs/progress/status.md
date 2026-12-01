# Status

_Last updated: 2026-12-01 IST by Claude Code (Task 1 implemented by a subagent; awaiting review)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** build started; Task 1 code complete on `task-01-scaffold` (not merged, not pushed).
- **Current task:** **Task 1** on branch `task-01-scaffold`: all 13 steps ticked in `docs/superpowers/plans/2026-11-30-stage-1a.md`; review pending, live sign-in e2e pending Clerk keys.

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- **Task 2 (subagent), steps 1-3 done:** schema (`src/db/schema.ts`, pg enums + exported unions), `drizzle/0000_initial-schema.sql` (`pnpm db:generate --name …`), lazy `getDb()` in `src/db/client.ts`, `scoped(orgId, db?)` in `src/db/scoped.ts`, `ensureOrganisation(db, …)` + `findOrganisationId` in `src/db/organisations.ts`; `requireOrg` looks the org up before asking Clerk. Tests reuse `tests/db/test-db.ts` (PGlite). Gotchas: Drizzle can't type a generic table, so `scoped.ts` states row types with overload signatures (no `as`); drizzle-kit's `drizzle/meta/*.json` names are ignored by the kebab-case lint. Next action: Step 4 (run `pnpm vitest tests/db`), Step 5 final commit.
- **Task 2 delegated to a subagent** (2026-12-01). If the session dies: `git log task-01-scaffold..task-02-db-schema`, then continue from the first unchecked Task 2 step. Once PR #1 is merged, rebase onto `main` before opening the Task 2 PR.
- **Task 1 complete and reviewed** (2026-12-01: typecheck, lint, 34/34 tests and tokens check pass; auth/middleware match the plan). PR open from `task-01-scaffold`. Next action: lead squash-merges once CI is green, then Task 2 on `task-02-db-schema` (subagent-driven).
- **Live e2e pending Clerk keys:** `tests/e2e/live/sign-in.spec.ts` is written but has never run. Once `.env.local` has the keys and test user: `pnpm e2e:live` (= `playwright test --project live`).
- **Stub for Task 2:** `src/db/organisations.ts` `ensureOrganisation()` throws "not implemented until Task 2"; `requireOrg()` calls it, so nothing calls `requireOrg()` yet (`/` doesn't). Task 2 replaces the stub (tip: look the org up before asking Clerk for its name).
- **Deviations from the plan (Task 1):**
  - Clerk v7 (Core 3): themes come from `@clerk/ui/themes` and the option is `theme`, not `baseTheme` from `@clerk/themes`. The root `ClerkProvider` gets the light appearance; `<SignIn>`/`<CreateOrganization>` get the dark theme via `useClerkAppearance()` (needs the client-resolved theme).
  - `pnpm test` is `vitest run` (pnpm 9 rejects `pnpm test --run`/`--coverage` as unknown options); hook and CI use `pnpm run test --coverage`. `pnpm test:watch` watches.
  - CI e2e is skipped until mock mode exists: `if: hashFiles('src/mocks/mode.ts') != ''` switches it on automatically in Task 11; Lighthouse switches on with `src/app/(app)/work/page.tsx`. CI sets `SKIP_ENV_VALIDATION=1` job-wide.
  - `src/env.ts` is validated from `next.config.ts` (so `pnpm dev/build/start` fail without env); `SKIP_ENV_VALIDATION=1` skips it (vitest sets it). Clerk test-user vars and `APP_TODAY` are optional.
  - check-file's built-in `KEBAB_CASE` rejects names starting with a digit and `NEXT_JS_APP_ROUTER_CASE` rejects `[[...sign-in]]`, so `eslint.config.mjs` uses custom globs; non-JS files (md/json/css/yml/sql/html/sh) are name-checked through check-file's processor. `.claude`, `.github`, `.husky` dot-folders are allowed; `.size-limit.mjs` is a tool-mandated name (ignored).
  - size-limit measures first-load JS per route from Next's `app-build-manifest.json` (`pnpm size` after `pnpm build`).
  - `pnpm.overrides` pins `postcss` 8.5.34 (Next 15.5.29 ships 8.4.31 with high-severity advisories; `pnpm audit --prod` is clean).
  - React 19.2.9 (not create-next-app's 19.1.0) for the RSC security fixes; Vitest 5 + Vite 8.
  - Extra small modules beyond the plan's list: `src/lib/request-id.ts`, `src/lib/clerk-appearance.ts`, `src/hooks/use-clerk-appearance.ts`, `src/components/theme-toggle.tsx`, `themed-sign-in.tsx`, `themed-create-organization.tsx`, with unit tests for format, logger and request id.
- Step-by-step checkpoint notes for Task 1 are in the `wip:` commit messages and history of this file.

## Next actions
1. Lead: squash-merge the Task 1 PR when CI is green; set branch protection on `main` as `docs/contributing.md` describes.
2. Lead: create a Clerk dev instance (Organizations on, sign-up Restricted, Email + Microsoft) and a test user; put the keys in `.env.local`.
3. Task 2 on `task-02-db-schema`.

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- **Clerk dashboard (Task 1 Step 2, by hand):** create a Clerk dev instance; enable Organizations; set sign-up to **Restricted** (invited emails only); enable Email + Microsoft sign-in; create a test user; put `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_TEST_USER_EMAIL`, `CLERK_TEST_USER_PASSWORD` in `.env.local` (and later as CI/Vercel secrets).
- Parked decisions in design doc §16 (product ownership/IP check first).
