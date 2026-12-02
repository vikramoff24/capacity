# Status

_Last updated: 2026-12-02 IST by Claude Code (Tasks 1–10, 12–15 merged; 11, 16, 17 running)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** build. Subagent-driven (decisions.md). Each task is on its own branch, **stacked** on the previous one, with a PR targeting the previous branch.
- **Current tasks (parallel worktrees from `main`, agents never push):** Task 11 mock mode (`task-11-mock-mode`; done, finishing the 15b leftovers: overview e2e, mock user name, self-hosted Outfit font); Task 16 (`task-16-timeline-people-work`); Task 17 (`task-17-leave-reports-settings`). 16 and 17 add e2e after Task 11 merges (message them then). Merged: PRs #1–#18. Last: Task 18 (design sync).
- **Current tasks (parallel, 2026-12-01):** Task 9 (main checkout, `task-09-ado-csv-import`); Task 10 (worktree, `task-10-data-layer`, from `task-14-nightly-snapshots`); Task 12 core (worktree, `task-12-ado-connection`, from `main`; mock-mode wiring left for Task 11); Task 15a shared UI (worktree, `task-15a-shared-components`). Task 14 is in PR #10.

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- **Recovery after a cut-off:** `git worktree list` and `git branch -a` show every agent's branch. Each agent commits `wip:` after every step and never pushes; the main session reviews, pushes and opens one PR per task against `main`. Next in line: Task 11 (mock mode) once Task 10 is reviewed; then the Overview screen (Task 15) and the mock-mode wiring for Task 12; then 13 ∥ 16 ∥ 17; then 18.
- **Parallel work (from 2026-12-01):** independent tasks run at the same time; parallel agents work in their own git worktrees and branch from `main`. Only the main session edits status.md, session-log.md and decisions.md.
- **Task 14 (snapshots)** is running in a worktree on `task-14-snapshots` (from `main`), alongside Task 8. If the session dies: look for that branch (`git worktree list`, `git branch -a`), check its `wip:` commits and continue from the first unchecked Task 14 step.
- **Task 15a (shared UI components)** is running in a worktree on `task-15a-shared-components` (from `main`): nav pills, count-up, bars, ring, confetti, query state, reduced-motion hook. Task 15 steps stay unticked until the screens are done. If the session dies: `git worktree list`, check its `wip:` commits, and continue.
- **Dependency order from here:** 9 needs 8; 10 needs 2–9; 11 needs 10; then 12 ∥ 15; then 13 ∥ 16 ∥ 17 (13 needs 12; 17 needs 8–15); 18 last.

- **Task 8:** done on `task-08-excel-import` (`parseTrackerWorkbook` in `src/import/excel.ts`; types/zod in `src/import/types.ts`; 39 import tests). Next: review and PR to `main`. Gotcha: `pnpm lint` also lints the Task 14 worktree under `.claude/worktrees/` and fails there; use `--ignore-pattern '.claude/**'` until it's gone. **Implementer's choices, lead to confirm:** extra problem codes `unknown_status`, `duplicate_person`, `duplicate_allocation` (DB allows one allocation per person × item), `no_title`, and `ImportProblem.skipped`; unknown person → assignment keeps the item but skips the allocation, leave row skipped; unknown/blank Status → `in_progress` (On Hold → `not_started`), unknown/blank Approval → `pending`, Cancelled leave → `rejected`; Allocation % → % -formatted cells × 100, else ≤ 1 is a fraction and > 1 already a %; Leave Type containing "half" → half day on the last day, holiday name/notes "half" → half holiday; rows with the same ADO id (or same title when unlinked) merge into one item spanning all their dates, type `Assignment`; text dates are day-first (`10/11/2026`); a missing sheet or required column throws `TrackerFormatError`.
- **Task 9:** reviewed 2026-12-01 (254 tests; import coverage 100% lines / 97.8% branches); PR open against `main`.

### Finished, reviewed and merged: Tasks 1–7 are all in `main` (PRs #7 and #8 merged 2026-12-01, CI green)
| Task | Branch | PR | Tests after |
|---|---|---|---|
| 1 Scaffold, Clerk, gates | `task-01-scaffold` | #1 → main | 34 |
| 2 DB schema, `scoped()` | `task-02-db-schema` | #2 → task-01 | 52 |
| 3 Engine types, calendar, `nov2026` | `task-03-engine-calendar` | #3 → task-02 | 72 |
| 4 Availability and leave | `task-04-availability` | #4 → task-03 | 87 |
| 5 Load grid | `task-05-load-grid` | #5 → task-04 | 119 |
| 6 Item health | `task-06-item-health` | #6 → task-05 | 163 |
| 2–6 into `main` (+ benchmark CI fix) | `task-06-item-health` | **#7 → main** | 163 |
| 7 Period summaries | `task-07-period-summaries` | #8 → main | 175 |
| 8 Excel import | `task-08-excel-import` | #9 → main | 213 |

**Process from now on:** stacked PRs merge into their base branch, not `main` (the lead merged #2–#6 that way on 2026-12-01). Every task PR targets `main` from now on. Task 7: wait for PR #7 to merge, then open its PR against `main`.

### Notes later tasks need
- **Deploy readiness (2026-12-02):** `vercel.json` crons (snapshot `0 19 * * *` UTC = 00:30 IST; ADO sync every 5 min; region `bom1`); `.github/workflows/migrate.yml` (separate migration job, skipped until the `DATABASE_URL_MIGRATE` secret exists); `cron-fallback.yml` (manual only); `.env.example` matched to `src/env.ts` by a test; `docs/deploy.md` (go-live checklist), `README.md`. **Gap for live use:** onboarding creates the organisation but there is **no first-team setup screen** (design doc §16.4), so a live org has no team until one exists. Mock mode is unaffected. Lead decisions: Vercel Pro (5-min crons) or Hobby + GitHub Actions fallback; a custom domain for Clerk production; an Entra app for Microsoft sign-in; Neon backup retention (30 days per standards); PAT scope (Read for 1a vs Read & write for 1b).
- **Flaky e2e (2026-12-02):** axe ran while cards were still animating, which caused random `color-contrast` failures (it failed CI on PR #22). Every axe check now waits on `waitForAnimationsToSettle` (`tests/e2e/e2e-helpers.ts`) first. The theme-toggle test retries its click until hydration has happened. New e2e: always settle animations before axe, and never rely on a click landing before hydration.
- **Test timeouts (2026-12-02):** `vitest.config.ts` raises `hookTimeout` to 60 s and `testTimeout` to 20 s. PGlite setup timed out in the pre-push gate when several agents loaded the machine (load 50–70), which blocked pushes. Run at most ~3 heavy agents at once.
- **UI review fixes (2026-12-02):** `CountUp` settles to the final value with a timer, because animation frames pause in background tabs and left the numbers frozen (that was the 60%/61% and "1.5 days" seen in the browser; the calculations were right). The ring's tick coordinates are rounded to 3 decimals, which fixed a hydration mismatch (the dev overlay's "2 Issues"). Clerk `createRouteMatcher` deprecation: there's no drop-in replacement, so it stays (lead's call).
- **LCP fix (2026-12-02):** the shared `card-in` entry animation must never start at `opacity: 0`. Invisible elements aren't LCP candidates, which pushed the Overview LCP to about 5 s in Lighthouse CI. It now rises 14px out of a blur, without fading. Motion spec #1 changes from "fade + rise + blur" to "rise + blur" (lead to note). LCP is about 0.76 s on every run.
- **Timeline, People, Work (Task 16):** pages `/timeline`, `/people` and `/work` with per-view loaders; URL state through `nuqs`. Synced items are read-only with an Open in Azure DevOps link and Sync now; manual and Excel items get the ‹ › nudge plus start/end fields. Mock e2e runs on **one worker** (the specs share one in-memory DB), on fixed port 3101. Parallel agents running e2e at the same time clash on that port, so run e2e one agent at a time or rely on CI. Toasts go through `src/lib/notify.ts` (lazy toaster). The Lighthouse CI step builds in mock mode first. Implementer's choices for the lead: an extra "Free" chip on People; Azure DevOps write-back and conflict UI left out (read-only in 1a).
- **Mock mode (Task 11):** `pnpm dev:mock` runs with no database, Clerk or secrets (in-memory PGlite seeded with November; today 2026-11-10; mock ADO with sync end to end via `POST /api/dev/azure-devops/tasks/:id` + `syncNow`/cron with `MOCK_CRON_SECRET`); `POST /api/dev/reset`. Mock + `APP_ENV=production` refuses to start. One shared MSW server (`src/mocks/node.ts` in `vitest.setup.ts`; ADO helpers add handlers to it). The browser scenario (`default/empty/error/slow`) resets all queries so they refetch through MSW. **CI now runs `pnpm e2e`** (14 tests incl. Overview). The query client retries once and never on a 4xx (live too). Outfit is self-hosted (`next/font/local` from `@fontsource/outfit@5.3.0`), so the build no longer downloads Google Fonts.
- **Overview (Task 15b), rules for Tasks 16–17 (first-load budget 200 KB; the Overview is 192 KB):**
  - Use `LazyBars`, `LazyRing` and `LazyConfetti` from `src/components/lazy-charts.tsx`.
  - Pages import their loader from a per-view file (e.g. `src/server/overview-loader.ts`), never from `view-loaders.ts`, which pulls in every feature's hooks.
  - Entry animations are CSS. `CountUp` doesn't use motion's `animate`. zod and the view schema load on the first client fetch.
  - The overview view gained `peak` on overloaded entries and `teamLoad.figures`. Phones show only the KPIs, Needs attention and Team load.
  - **Waiting on Task 11:** remove `test.fixme` from `tests/e2e/overview.spec.ts` and tick Task 15 Steps 1–4. In mock mode, `src/server/user-name.ts` must return the seeded user's name.
  - Implementer's choices for the lead: where the canvas and the data disagree, the data wins (3 free this week, week 9–15 Nov); the ring says Over / Tight (≥ 85%) / On track; "Resolve" strikes the entry through for the session.
- **ADO sync (Task 13):** `runAzureDevOpsSync(db, { orgId, teamId }, { trigger, now, createClient?, log? })` uses the `sync_runs` lock and reconciles on the first successful run each clock hour. Cron `/api/cron/azure-devops-sync` (`CRON_SECRET`); `syncNow()` + `useSyncNow()`; `pnpm sync:dev`. The read-only rule (`OWNED_BY_AZURE_DEVOPS`) blocks real changes to the title, dates, state or assignee of synced items. **For Task 11:** run the sync against the mock store in mock mode. **For Task 17:** a "Sync now" button in Settings. Implementer's choices for the lead: `datesFromSprint` isn't stored (no column); the sync never sends an estimate.
- **Data layer (Task 10):**
  - `loadEngineInput({ db, orgId, teamId, today })` and `loadTeamData` read a team in 6 queries.
  - View builders take `TeamData` (`teamDataFromInput(nov2026, team)` builds one).
  - 7 GET routes `/api/v1/*` (optional `?team=`; hooks get the team from `<TeamProvider>`, default `current`), 14 actions, `queryKeys`, one hook per view and per action.
  - `pnpm db:seed` writes Vidal International / Frontend / Vikram. The fixture lives in `src/db/nov-2026.ts`; the test path re-exports it. The snapshot cron uses `loadEngineInput`.
  - **Results:** `src/lib/errors.ts` is the single source of `ActionResult` and `ErrorCode`, including `OWNED_BY_AZURE_DEVOPS` (409). `src/lib/action-result.ts` keeps the helpers.
  - **Schema** is split into `schema-base.ts`, `schema-core.ts` and `schema-integrations.ts`; `schema.ts` only re-exports.
  - **For Task 11:** MSW handlers = `teamDataFromInput` + `build*View`; mock auth uses `SEED` from `src/db/seed.ts`.
  - **For 15–17:** prefetch with `src/server/view-loaders.ts`.
  - Import previews are held in one server's memory for 30 min; they need a table before running on more than one server (`TODO(CAP-17)`).
  - Signed-out API calls get `requireOrg`'s redirect, not a 401.
- **ADO connection (Task 12):** tables `integration_connections` and `sync_runs` (`drizzle/0001_azure-devops-connection.sql`). `src/integrations/crypto.ts` uses AES-256-GCM, and lint stops imports from outside `src/integrations/**` and the settings actions. The client has a timeout, 3 retries with backoff and `Retry-After`, typed `AdoError`, and zod checks. `connectionStatus` and 4 settings actions. MSW: `createAzureDevOpsHandlers(store, scenario)` and `createAzureDevOpsStore()` in `src/mocks/azure-devops/`. **Left for Task 11:** run the handlers through `src/mocks/node.ts`, seed a mock connection, and add `POST /api/dev/azure-devops/tasks/:id`. **For Task 13:** use `ADO_TASK_FIELDS`, `findConnection` and `toConnectionView`; the store has 11 Tasks (100803 and 97407 are not Tasks). `src/lib/action-result.ts` may overlap with Task 10's version. Implementer's choice for the lead: only `dev.azure.com` and `*.visualstudio.com` URLs are accepted (no on-premises servers). `msw` is 2.15.0.
- **Shared UI (Task 15a):** `NavPills` (top at ≥ 820px, bottom below; More → `/settings`), `CountUp {value, suffix?, decimals?}`, `Bars {items: {id,label,name?,value 0..1,highlight?,tip}[]}`, `Ring {value 0..1,label}`, `Confetti {trigger}`, `QueryState {query, empty, children(data), isEmpty?, skeleton?, errorMessage?}`, `useMediaQuery`, `useReducedMotion(setting?)` + `ReducedMotionProvider`. Motion durations were added to `design/tokens.json` (design sync, Task 18, must carry them to the canvas). The token build writes `--breakpoint-app`. The `(app)` layout must pad the bottom on phones for the fixed bottom nav. Component tests run in jsdom via `tests/components/dom-setup.ts`.
- **Git hooks in worktrees:** tests drop `GIT_*` variables (`tests/setup/strip-git-env.ts`, also in PRs #10 and #11).
- **Git hooks and tests (2026-12-01):** inside a worktree, git hooks export `GIT_DIR` and related variables. During one pre-push from a worktree, `check-progress.test.ts` inherited them. It committed throwaway commits onto `task-14-snapshots` and pushed them; it also set `core.bare=true`, plus `user.name=Test`, `user.email=test@example.com` and `commit.gpgsign=false` in the shared `.git/config`. All are repaired. Fix: `tests/setup/strip-git-env.ts` (Vitest `setupFiles`, on PR #10 and the Task 9 branch). **Squash-merge PR #10**: two of its commits are authored "Test", and squashing gives them the lead's name. Task 15a's commits made before the repair are also "Test": reset their author when reviewing it. The junk branch `task-14-snapshots` on GitHub is for the lead to delete.
- **ADO CSV import (Task 9):** `parseAdoCsv(text, { timezone, effortUnit, hoursPerDay, stateMap, people, projectUrl? })`; `commitImport(db, { orgId, teamId, markMissing? }, preview)`. `scoped` gains `upsert`, `updateWhere`, `removeWhere` and `excluded()`. **For Task 13:** reuse `src/import/ado-fields.ts`; call `commitImport` with `markMissing: false` for incremental syncs; reconcile needs its own flagging.
- **Git hooks and tests:** inside a worktree, git hooks run with `GIT_DIR` and other variables pointing at the real repo. On 2026-12-01 the pre-push run of `check-progress.test.ts` committed its throwaway commits onto `task-14-snapshots` and pushed them. Fixed: `tests/setup/strip-git-env.ts` (Vitest `setupFiles`) drops every `GIT_*` variable before tests run. Task 14 is now on `task-14-nightly-snapshots`; the remote branch `task-14-snapshots` holds only junk and should be deleted (the lead's action).
- **Snapshots (Task 14):** `src/db/period-source.ts` defines `LoadEngineInput`. The cron route `/api/cron/snapshot` (GET and POST, `CRON_SECRET`) uses a stand-in loader that always fails until **Task 10 swaps in `loadEngineInput`** (one line in the route). `src/lib/today.ts` (`getToday`, `previousDay`, honours `APP_TODAY`) exists already, so Task 10 reuses it. A past day without a snapshot falls back to live figures. Implementer's choices for the lead: snapshot date = "today" for effort rates; deactivated people still count on snapshotted days.
- **Second hook leak (2026-12-01):** pushing `fix-audit-uuid` from a worktree branched off `main` (no `strip-git-env` fix yet) leaked again. It set `core.bare=true` and **`core.hookspath=.no-hooks`** (hooks off) plus the Test identity; all repaired. The local junk branch `fix-audit-uuid` in the Task 15a worktree can be deleted. **Until the fix is in `main`, push only from the main checkout or from branches that contain `tests/setup/strip-git-env.ts`, and check `git config --local --list` after every push.**
- **Audit override (2026-12-01):** `pnpm.overrides` forces `uuid` 11.1.1, because `exceljs` 4.4.0 (its latest release) pulls `uuid` 8.3.2 (GHSA-w5hq-g745-h8pq, moderate), which failed `pnpm audit --prod` in CI on every PR. Remove the override when exceljs updates.
- **Worktrees:** parallel agents live in `.claude/worktrees/` (ignored by git, eslint and tsc). Remove each one with `git worktree remove` after its PR is open.
- **Import types (Task 8, for Task 9):** `src/import/types.ts` has zod schemas. `New*` rows carry no ids and link by keys: person = `matchKey(name)`; work item = `id:<externalId>` or `title:<matchKey(title)>`. Every row has `sourceRow`; `ImportProblem.skipped`. A bad file throws `TrackerFormatError`.
- **Period API:** `periodSummary(input, { from, to }, grid?)` and `freeDays(input, personId, { from, to })` take a range object (max-params 3). November team: working 120, leave 16, available 104, load 63, free 43, utilisation 61%, 2 overload days. Implementer's choices waiting for the lead: part-time leave capped at that day's working value; utilisation 0 when nothing is available; free summed per day.
- **Benchmarks** (`*.bench.test.ts`) run only via `pnpm test:bench` (pre-push and CI), never under coverage. Coverage slowed the load grid to 53 ms in CI and failed PR #7 once.
- **Commands:** `pnpm test` = `vitest run`; coverage `pnpm run test --coverage`. `SKIP_ENV_VALIDATION=1` skips env checks (vitest and CI set it).
- **CI:** e2e switches on when `src/mocks/mode.ts` exists (Task 11); Lighthouse when `src/app/(app)/work/page.tsx` exists.
- **Clerk v7:** themes from `@clerk/ui/themes`, option `theme`.
- **Live e2e** `tests/e2e/live/sign-in.spec.ts` has never run (no Clerk keys yet): `pnpm e2e:live`.
- **DB:** booleans are `is_…`. Drizzle can't type a generic table, so `scoped.ts` uses overload signatures. `daily_snapshots.items` is untyped jsonb: zod-parse it in Task 14. Test DB helper: `tests/db/test-db.ts`.
- **Source enum** is `manual|azure_devops|excel` (plan), but design doc §4 says `…|jira|csv`. ADO CSV imports use `azure_devops`; add `jira` in stage 3 with a forward migration.
- **Fixture `nov2026`:** person ids are bare names (`shrey`); allocation ids `a-<itemId>`; leave ids `l-<person>-<type>`. Canvas guesses waiting for the lead to confirm: all leave approved, none half-day; 28143 and 80021 start in October; backlog items 100803, 97407 and `manual-referral` are undated and `not_started`.
- **Engine API:** `leaveOn(leaves, { personId, d, statuses })` takes an object (max-params 3). `loadGrid` gives every person a row, inactive included (Task 7 filters to active). Load scales to the day, and shared effort is split by available days (decisions.md); pinned assignees keep their % and don't share the effort (lead to confirm). `load.ts` exports `availableDaysLeft` and `COUNTED_STATES`.
- **Health:** `not_started_near_end` = ≤ 2 working days after today up to the due date. Overdue items get `reasons: []`. Task 16 shows `overloaded_in_window` as the canvas "Overloaded" chip. All 14 November items match the canvas.

## Next actions
1. Review Tasks 9, 14 and 15a as each finishes (all running); open a PR against `main` for each; then Task 10. Offer the lead a local preview page for the shared components.
2. Lead: set branch protection on `main` (`docs/contributing.md`).
3. Lead: Clerk keys (see open questions).

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- **Clerk dashboard (by hand):** create a dev instance; enable Organizations; sign-up **Restricted**; Email + Microsoft sign-in; create a test user; put the keys in `.env.local`.
- **Confirm the fixture's canvas guesses** (listed above).
- **Task 9 implementer choices:** links null without `projectUrl`; blank Remaining Work falls back to Original Estimate; zone-less timestamps read as UTC and only ISO dates accepted; new problem codes `no_id` and `duplicate_item`; re-import keeps the app's own estimate, notes, pinned % and per-person dates; ADO allocations follow Assigned To (others removed); an empty preview marks nothing missing. OK?
- **Task 8 implementer choices** (see the Task 8 line above): new problem codes `unknown_status`, `duplicate_person`, `duplicate_allocation`, `no_title`; unknown Status → in progress, On Hold → not started; unknown Approval → pending, Cancelled → rejected; "half" in a leave type = half day on the last day; text dates read day-first; rows for the same work item merge into one item. OK?
- **Task 7 implementer choices** (flagged in decisions.md): OK?
- **Pinned + effort on one item:** pinned assignees keep their % and don't take a share of the effort. OK?
- Parked decisions in design doc §16 (product ownership/IP check first).
