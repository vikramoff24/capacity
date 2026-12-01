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
- **Task 6 in progress on `task-06-item-health` (subagent, 2026-12-01):** Steps 1–4 done: tests in `tests/engine/health.test.ts` (plan examples + every canvas item) and `tests/engine/health-edges.test.ts` (edge cases); `src/engine/health.ts` implemented (`availableDaysLeft`, `COUNTED_STATES` now exported from `load.ts`; `NEAR_END_WORKING_DAYS` in `constants.ts`). 163 tests pass, engine coverage 100%, lint/typecheck clean. Next action: Step 5, write edge-case notes here and commit `feat: overdue / at-risk / on-track rules`.
- **Task 5 complete on `task-05-load-grid` (subagent, 2026-12-01), awaiting review:** all steps ticked; typecheck, lint and all tests pass (25 in `tests/engine/load.test.ts`, 6 in `load-scaling.test.ts`, + benchmark; 119 in all); `src/engine` coverage 100%. Next action: review, then Task 6 on a branch stacked on this one.
  - Built: `src/engine/load.ts` — `DayCell`, `LoadGrid` (type used by Task 7), `DateWindow`, `allocationWindow`, `loadGrid`. `availability.ts` gained `PersonContext`, `personAvailableOn`, `personTentativeOn` (person already resolved, leaves pre-filtered); `availableOn`/`tentativeOn` delegate to them.
  - Rules as built: allocation start/end override the item's field by field; window null if a date is missing or end < start. Pinned % wins on every day; else effort (`remainingDays ?? estimateDays`) on days ≥ today = effort ÷ the person's available days over [max(today, start), end] (independent of the grid range; 0 when that sum is 0, never NaN/Infinity); else flat 1.0 (also on past days). Per-item loads rounded to 2 dp; `load` = rounded sum of the rounded item loads (so items add up to the cell); `overloaded = load > available`. No items on days with available 0.
  - `DayCell.leave` = `min(approved leaveOn, workingDayValue)` (16 for the fixture month); `tentative` = pending leave on a working day; `holiday` = name of any holiday that day (full or half) or null.
  - **Choice:** every person in `input.people` gets a row, inactive included (design doc silent; matches `availableOn`); Task 7 filters to active. Allocations to unknown people/items are skipped.
  - Fixture check: November grid totals 63 days of load and 2 overloaded cells (canvas numbers); plan's 7/15 and 8/12 expectations hold at 2 dp. No plan/fixture conflicts found.
  - Benchmark `tests/engine/load.bench.test.ts`: seeded (mulberry32) 50 people × 120 items (~180 allocations) × 31 days, warm-up + median of 5: ~5 ms locally vs 50 ms budget; low CI risk.
  - **Lead decisions applied (2026-12-01, see `docs/progress/decisions.md`):** flat and pinned % scale to the day (`pct/100 × available(d)`); an effort item's remaining is shared across its effort-based assignees by available days (rate = remaining ÷ all assignees' available days left; each day = rate × available(d)). Pinned assignees keep their % and don't share. Tests in `tests/engine/load-scaling.test.ts`; shared builders in `tests/engine/load-helpers.ts`. November still totals 63 days of load and 2 overloaded cells (no half days in the fixture).
  - Notes for Task 6: an effort item with 0 available days left gets no load anywhere; detect `no_available_days` when the item's combined available days left (all effort assignees) is 0 (`effortRates`/`availableDaysLeft` in `load.ts` are private; export if useful). Task 14: `snapshotRows` can map a one-day `loadGrid` (cell has available/load/leave/overloaded/items).
- **Task 4 complete on `task-04-availability` (subagent, 2026-12-01), awaiting review:** all steps ticked; typecheck, lint and 87 tests pass (15 in `tests/engine/availability.test.ts`); `src/engine` coverage 100%. Next action: review, then Task 5 on a branch stacked on this one.
  - Built: `src/engine/availability.ts` — `leaveOn`, `availableOn`, `tentativeOn`, `roundDays`; constants `DAY_DECIMALS = 2`, `PERCENT = 100`.
  - **Deviation:** `leaveOn(leaves, { personId, d, statuses })` takes a query object (`LeaveQuery`), not 4 positional params: `max-params` is 3 and the standards say "pass an object beyond that". Plan Task 4 interface and test updated.
  - Edge cases (each tested): a one-day leave with `halfFirst`, `halfLast` or both = 0.5, never 0; overlapping full + half leave → 1 (max). Leave on a half holiday clamps at 0. Leave on weekends/holidays changes nothing (availability is already 0) and pending leave there is not tentative. **`leaveOn` ignores the calendar**, so Tasks 5/7 must count leave days as `min(leaveOn, workingDayValue)` or only on working days (fixture total 16). Unknown `personId` → `availableOn`/`tentativeOn` throw `RangeError` (a bug, not data; `leaveOn` just returns 0). Inactive person: availability unchanged (design doc says nothing; Task 7 filters to active people). Rejected leave ignored. Results rounded to 2 dp (`0.7 − 0.5` → `0.2`). Part-time × half leave follows design doc §6 literally: 50% person on half-day leave → 0.
- **Task 3 complete on `task-03-engine-calendar` (subagent, 2026-12-01), awaiting review:** all 5 steps ticked; typecheck, lint and 72 tests pass (20 in `tests/engine/calendar.test.ts`); `src/engine` coverage 100%. Next action: review, then Task 4 on a branch stacked on this one.
  - Built: `src/engine/types.ts` (plan interfaces verbatim), `src/engine/constants.ts`, `src/engine/calendar.ts` (`eachDay`, `workingDayValue`, `workingDaysBetween`, plus `parseISODate`/`toISODate`; local-date parsing with date-fns, RangeError on non-ISO or impossible dates), `tests/fixtures/nov-2026.ts`.
  - Fixture reproduces the canvas: 120 working, 16 leave, 104 available, 63 days load (61%), 2 overloaded days (Aditiya 12–13 Nov); week 10–13 Nov = 17 available; Sanskar free 9 days 10–23 Nov.
  - Person ids are bare lower-case names (`shrey`, not `p-shrey`) because the Tasks 4–7 tests use them. Allocation ids `a-<workItemId>`, leave ids `l-<person>-<type>`.
  - Canvas guesses: day offsets < 1 read as October (28143 starts 19 Oct, 80021 starts 27 Oct); all leave approved, none half-day (canvas shows "Approved"); backlog items 100803 (Vishok), 97407 (unassigned) and manual "Referral" (id `manual-referral`) included with no dates and state `not_started` (canvas shows "—"); 28143 has no title beyond its id.
- **Task 2 complete on `task-02-db-schema` (subagent, 2026-12-01), awaiting review:** all 5 steps ticked; typecheck, lint and 52 tests pass (17 in `tests/db`). Next action: review, then PR (after PR #1 merges, rebase onto `main`). Then Task 3.
  - Built: `src/db/schema.ts` (11 tables, pg enums `work_item_source`/`state_category`/`leave_status` with exported TS unions and value arrays), `drizzle/0000_initial-schema.sql`, `drizzle.config.ts`, `pnpm db:generate` / `pnpm db:migrate`, `src/db/client.ts` (lazy `getDb()` on postgres-js; `Database` type also fits PGlite), `src/db/scoped.ts`, `src/db/organisations.ts` (`ensureOrganisation(db, clerkOrgId, name)` upsert via `on conflict (clerk_org_id) do update … returning id`, plus `findOrganisationId`). `requireOrg` looks the org up first and only asks Clerk for the name when it's new. Reusable PGlite helper: `tests/db/test-db.ts` (`createTestDb()`).
  - `scoped(orgId, db = getDb())`: `select(table, where?)`, `insert(table, rows)` (strips `id`/`organisationId`/timestamps, sets `organisation_id`), `update(table, id, patch)` → updated rows, `remove(table, id)` → row count; `orgId` must be a uuid (zod). `organisations` can't be passed (no `organisation_id` column).
  - Deviations: booleans renamed per the `is_` rule (`is_half_day`, `is_active`, `is_half_first_day`, `is_half_last_day`, `is_overloaded`, `is_missing_from_last_import`, `is_reduced_motion`); `capacity_pct` stays `integer` as the plan says (0–100 check); `pinned_pct`, `hours_per_day` and all day figures are `numeric(6,2)` (`mode: 'number'`); `organisation_id` FKs are `on delete cascade` (standards: deleting an org deletes its rows; tested); people FKs `restrict` from leaves/snapshots/work items, `cascade` from allocations; work item `source` follows the plan (`manual|azure_devops|excel`), not the design doc's `jira|csv` (add enum values in a later migration). Constraint names are explicit snake_case. `drizzle/meta/*.json` added to the kebab-case lint ignores (drizzle-kit fixes those names).
  - Gotcha: Drizzle can't type queries on a generic table, so `scoped.ts` declares row types with overload signatures over an `OrgTable` implementation (no `as`). `daily_snapshots.items` is `jsonb` typed `unknown`; parse it with zod in the snapshot task.
- **Task 2 complete and reviewed** (2026-12-01: 52/52 tests, typecheck and lint pass; `scoped()` reviewed). Its PR targets `task-01-scaffold`. Once PR #1 is squash-merged, rebase `task-02-db-schema` onto `main` and retarget the PR.
- **Open point for later tasks:** the `work_item_source` enum is `manual|azure_devops|excel` (plan), while design doc §4 lists `manual|azure_devops|jira|csv`. ADO CSV imports use `azure_devops`; add `jira` with a forward migration in stage 3.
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
3. Review Task 2 on `task-02-db-schema`, then Task 3.

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- **Clerk dashboard (Task 1 Step 2, by hand):** create a Clerk dev instance; enable Organizations; set sign-up to **Restricted** (invited emails only); enable Email + Microsoft sign-in; create a test user; put `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_TEST_USER_EMAIL`, `CLERK_TEST_USER_PASSWORD` in `.env.local` (and later as CI/Vercel secrets).
- Parked decisions in design doc §16 (product ownership/IP check first).
