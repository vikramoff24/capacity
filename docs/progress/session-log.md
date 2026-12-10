# Session log

Append a new entry at the bottom at the end of every session.

## 2026-11-30 · claude.ai · design and planning
- **Done:** analysed the Excel tracker; brainstormed and wrote the design doc (stages 1a/1b/2/3, Tasks only, effort-based load, PAT + polling, conflicts); designed 14 screens on the canvas from the reference video; wrote the stage 1a build plan; added team React standards, engineering standards, mock mode, mandatory pre-push gates, design ↔ code sync, and this progress tracking.
- **Commits:** 14eb5af … (see `git log`), last: progress tracking setup.
- **Decisions:** see `docs/progress/decisions.md` (all dated 2026-11-30).
- **Also:** added Claude Code hooks so every new session loads this memory and can't end without updating it; checkpoint routine and automatic snapshots for compaction and usage-limit cut-offs.
- **Next:** lead picks subagent-driven or native; start Task 1.
- **Handoff:** work continues in Claude Code from this repo; plan has 18 tasks (Azure DevOps read-only sync now in 1a); design references in `design/reference/`.

## 2026-12-01 · Claude Code · Task 1
- **Found:** the repo had no commits and the remote was empty (the claude.ai commits never arrived), so I made a baseline commit on `main` and pushed it. Status corrected.
- **Done:** Task 1 (scaffold, shadcn/ui, tokens pipeline, Clerk sign-in, ESLint standards rules, husky gates, CI, env/logger/motion/format) built by a subagent on `task-01-scaffold` and reviewed. All gates pass.
- **Commits:** 57cf403 baseline; 9264928 … 1664243 Task 1 (`git log main..task-01-scaffold`).
- **Decisions:** execution is subagent-driven.
- **Deviations:** Clerk v7 theming (`@clerk/ui/themes`); `pnpm test` = `vitest run`; CI e2e switched off until Task 11; custom kebab-case globs. All listed in `status.md`.
- **Pending:** live sign-in e2e needs Clerk keys; `ensureOrganisation` is a stub until Task 2.
- **Next:** merge the Task 1 PR, then start Task 2.
- **Later the same day:** Task 2 (schema with 11 tables, Postgres enums, `scoped()`, concurrent-safe `ensureOrganisation`, PGlite test helper `tests/db/test-db.ts`) built by a subagent on `task-02-db-schema` (stacked on Task 1) and reviewed; 52 tests pass. Commits dd2e27f … ed90437. Next: Task 3.
- **Later:** Task 3 (engine types, calendar, `nov2026` fixture matching the canvas totals) on `task-03-engine-calendar`; 72 tests, engine coverage 100%. Commits de2d4d7 … b682b57. Next: Task 4.
- **Later:** Task 4 (availability, leave, tentative; half-day and overlapping leave) on `task-04-availability`; 87 tests. Commits 84cc805 … 7cb094c. Next: Task 5.
- **Later:** Task 5 (load grid, effort-based, benchmark ~5 ms), plus the lead's decisions: flat % scales to the day, shared effort split by available days. 119 tests. Commits fb9f5dc … 46aaf0e. Next: Task 6.
- **Later:** Task 6 (item health; all 14 November items match the canvas), 163 tests. Commits 33bf482 … dbbc7c0. Status.md condensed. Next: Task 7.
- **Later:** the lead merged #1–#6, but #2–#6 merged only into their stacked base branches. Opened PR #7 (`task-06-item-health` → `main`) to bring Tasks 2–6 into `main`; future task PRs target `main`. Task 7 is in progress (subagent; step 1 committed as e97d6c1). Next: review Task 7.
- **Later:** Task 7 (period summaries, November team figures match the canvas), 175 tests. PR #7 CI failed once: the load benchmark took 53 ms under coverage. Fixed with `pnpm test:bench` run separately (f502ca0, pushed to #7). Task 7 rebased on it. Next: Task 8.
- **Later:** the lead merged PRs #7 and #8, so `main` now has Tasks 1–7. Task 8 is in progress (subagent; step 1 committed as 2f49f25). Next: review Task 8, open its PR against `main`, then Task 9.
- **Later:** the lead asked for parallel agents. Task 14 (snapshots) is now running in its own worktree alongside Task 8. Decision recorded. Next: review Tasks 8 and 14 as they finish.
- **Later:** Task 8 (Excel import, 213 tests, import coverage 100% lines / 99% branches) reviewed. Fixed: agent worktrees under `.claude/worktrees/` were being linted, blocking pushes, so they are now ignored. Next: Task 9.
- **Later:** the lead asked when the frontend starts. Task 15a (shared UI components) is now running as a third parallel agent; the screens still wait for Tasks 10–11. Running: Tasks 9, 14 and 15a.
- **Later:** Task 9 (ADO CSV import, idempotent commit) reviewed. Found more damage from the worktree hook leak: `core.bare=true` (repaired by the Task 9 agent) and a test identity plus gpgsign=false in `.git/config` (removed). Authors reset on unpushed commits; PR #10 should be squash-merged. The fix was cherry-picked into Task 9.
- **Later:** pushing Task 14 from a worktree let `check-progress.test.ts` commit its throwaway commits onto the real branch (inherited `GIT_DIR`). Fixed with `tests/setup/strip-git-env.ts`; Task 14 re-pushed as `task-14-nightly-snapshots` (PR #10); the junk branch `task-14-snapshots` is left for the lead to delete. The lead asked for autonomous work using the most subagents, so Tasks 10 and 12 started in parallel with 9 and 15a.

## 2026-12-02 · Claude Code · parallel build, merges
- **Merged (squash, by Claude with the lead's autonomy approval):** #13 (uuid audit override + strip-git-env test fix), #10 (Task 14), #11 (Task 9), #12 (Task 15a), #14 (Task 12), #15 (Task 10). Conflicts in progress docs and `scoped.ts` were resolved by combining both sides; Task 10 + 12 were reconciled (schema split into base/core/integrations with no DB change; one `ActionResult`/`ErrorCode`).
- **Incidents:** a second hook leak from a worktree push (core.bare, hooks off, Test identity) was repaired; CI audit failure (uuid advisory) fixed; one flaky Google Fonts download in CI passed on re-run. The junk remote branch `task-14-snapshots` couldn't be deleted (blocked); the lead can delete it.
- **Running:** Tasks 11, 13 and 15b in parallel worktrees.
- **Next:** review and merge each; then Tasks 16 ∥ 17; then 18.
- **Later (2026-12-02):** merged #17 (Task 13 ADO sync) and #18 (Task 15b app shell + Overview; flaky Google Fonts build re-run). Task 11 is done and finishing the 15b leftovers; Tasks 16 and 17 started. All three agents hit the usage limit and were resumed after it reset.

## 2026-12-02 → 2026-12-03 · Claude Code · stage 1a completed in mock mode; session closed by the lead
- **Merged:** #20 (Task 11 mock mode), #21 (Task 16), #22 (deploy readiness), #23 (UI fixes + flaky e2e + test timeouts), #24 (Task 17), #25 (Task 18 tooling). **All 18 plan tasks are in `main`.**
- **Incidents and fixes:**
  - The Overview LCP was 5 s because `card-in` started at opacity 0. Now rise + blur.
  - CountUp froze in background tabs (that was the 60%/1.5 seen in the browser; the data was right).
  - The ring tick and tooltip hydration mismatches are fixed.
  - axe ran mid-animation (flaky contrast failures): it now waits for animations to settle.
  - The theme-toggle test clicked before hydration.
  - DB tests timed out under heavy machine load. Hooks now allow 60 s; keep to 3 or fewer agents.
  - The `/work` size budget is fixed with a lazy screen.
- **QA audit:** 0 blocker, 5 major, 17 minor.
  - The layout ones are fixed in PR #26.
  - The accessibility ones are partly fixed on `fix-qa-a11y` (local wip).
  - The audit specs are on `qa-ui-audit` (local wip).
- **Design sync:** the Design System artifact was created (https://claude.ai/artifact/B7C6nuzUgZFKqJM7mekJyh). It isn't installed on the canvas yet; the work is on `design-record-sync` (local wip).
- **Also:** the lead asked for a live agents dashboard. It was a local page at http://127.0.0.1:3600, built from the scratchpad and not in the repo, and was stopped at session end.
- **Next:** see status.md "In progress": merge #26, finish `fix-qa-a11y`, `qa-ui-audit` and the design sync, then the go-live inputs.
- **Later (2026-12-03):** the lead merged #26. I pushed #28 (`fix-qa-a11y`, partial; gates pass) and pushed `qa-ui-audit` without a PR (its marks still need updating). Added `docs/handover.md` (fixes analysis, QA status table, next steps) and `AGENTS.md` for a different coding agent. All agents stopped at the lead's request to save tokens.

## 2026-12-03 (later) · Antigravity · `qa-ui-audit` finished and verified
- **Found:** PRs #27, #28 (`fix-qa-a11y`), and #29 (`docs-session-handover`) were already merged into `main`, and PR #28 had already landed QA-04/05/11/16/18 and T17-1/2/3/4. Checked out `main` in the primary repo (detaching the stale task-18 worktree) and merged `main` into `qa-ui-audit` (`.claude/worktrees/agent-a8039ba36b8d81051`).
- **Done:** cleared all resolved `KNOWN_FINDINGS`/`test.fail`/`test.fixme` marks across `ui-audit.spec.ts`, `qa-walkthrough.spec.ts`, and `qa-walkthrough-states.spec.ts`. Fixed a real 32×18 touch-target failure on `<Switch>` (`src/components/ui/switch.tsx`) by wrapping its visual track in a 44×44 root button. Hardened `Add person` focus restoration (`src/features/people/components/people-screen.tsx`) and updated the phone `Work` heading check (QA-18) and dynamic-dialog wait in the walkthrough specs. Ordered `playwright.audit.config.ts` so parallel `ui-audit` finishes before sequential `qa-walkthrough` and `qa-walkthrough-states` (preventing mock-DB reset races).
- **Verified:** `tokens:check`, `typecheck`, `lint --max-warnings 0`, `test:bench`, `pnpm run test --coverage` (85 files / 754 tests), `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes < 200 kB), `pnpm audit --prod`, `playwright.audit.config.ts` (456/456), and `pnpm e2e` (501/501).
- **Next:** merge `qa-ui-audit` PR once CI is green, then QA-15 (if wanted) / live-mode first-team setup screen / lead go-live inputs. Design sync stays paused.

## 2026-12-03 (night) · Antigravity · fix `Ring` reduced motion (PR #31, merged)
- **Found:** `CI` on `main` (run `47154956412`) failed `tests/e2e/qa-walkthrough-states.spec.ts` `reduced motion › /` because `<motion.circle>` in `src/components/ring.tsx` started a `DURATION_RING` WAAPI animation on hydration and never cancelled it when `useReducedMotion()` flipped `true`.
- **Done:** switched `src/components/ring.tsx` to render a static `<circle pathLength={1} strokeDasharray={`${arc} 1`}>` when `reduced` is `true`, and updated `tests/components/ring.test.tsx`. Squashed & merged as PR #31.
- **Verified:** `ring.test.tsx` (4/4), Playwright `qa-walkthrough-states.spec.ts -g "reduced motion"` (4/4), and green PR #31 CI.

## 2026-12-03 → 2026-12-04 · Antigravity · Overview `‹ ›` week navigation (QA-15, PR #32)
- **Done:** added `?week=YYYY-MM-DD` validation and support across `isIsoCalendarDate` (`src/lib/iso-dates.ts`), `overviewParamsSchema`, `buildOverviewView`, `loadOverviewView`, `OverviewPage` prefetch, `overviewHandler`, `queryKeys.overview`, `fetchOverview`, `useOverview` (`OverviewWeekProvider` + `keepPreviousData`), `PanelCard` (`leading` prop), `WeekStrip` (`‹ prev / next ›` buttons), and `OverviewScreen` (`useWeekParam` keeping `/(app)` at `196.25 kB` < `200 kB`).
- **Verified:** `typecheck`, `lint --max-warnings 0`, `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size`, Overview/API/date unit & component tests (86/86), and Overview e2e + UI audit on `/` (50/50).
- **Next:** merge PR #32 once CI is green, then first-team live-mode setup / go-live inputs.

## 2026-12-04 · Antigravity · live Clerk + Neon setup, auth UI (PR #33), and first-team setup
- **Setup:** created Clerk dev application `Capacity Planner` (Organizations enabled, Membership required / personal accounts off, Open sign-up per lead decision, Email + Password + Microsoft SSO, `/sign-in` + `/sign-up` component paths, `E2E Test Org` + test user) and Neon Postgres project `capacity-planner-dev` (AWS `ap-southeast-1`, Postgres 18), applied Drizzle migrations (`0000`–`0001`), and configured local `.env.local`.
- **Done (PR #33, merged):** `feat/clerk-auth-ui` added `/sign-up` (`ThemedSignUp`), `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `UserMenu` + `React.lazy` `LazyUserMenu` (`<UserButton />`) in `NavPills` and `/onboarding`, fixed `cronContext()` / `sync-dev.ts` to always use `MOCK_CRON_SECRET` in mock mode when `.env.local` defines a live `CRON_SECRET`, and recorded Open sign-up + Neon dev DB decisions in `decisions.md` / `deploy.md`.
- **Done (`feat/first-team-setup`):** added `findFirstTeam`, `requireTeamOrg` gating all `(app)` pages, `/onboarding/team` (`LazyFirstTeamSetupScreen`, `createFirstTeam` action with idempotent creation + default `stateMappings` seeding, shared `WorkingWeekPicker`, `isTimeZone`), `AFTER_CREATE_URL = '/onboarding/team'`, and live Playwright E2E fixes (`playwright.config.ts` readiness URL `/sign-in` and `tests/e2e/live/sign-in.spec.ts`).
- **Next:** merge `feat/first-team-setup` PR once CI is green, remove merged worktrees, then production go-live inputs (`docs/deploy.md`) or design sync when unpaused.

## 2026-12-05 · Antigravity · ADO email + Start/End date sync without area/iteration deps (`feat/ado-email-sync-and-dates`)
- **Live Azure DevOps discovery:** verified access against `https://dev.azure.com/vidalhealth` (`Vidal International`, process `Agile_Vidal_International- Kanban_Oman`). Tasks expose `Start Date` (`Microsoft.VSTS.Scheduling.StartDate`) and `End Date` (`Custom.EndDate`, while `Microsoft.VSTS.Scheduling.FinishDate` is unused), span multiple area/iteration paths, and match `[System.AssignedTo] IN (...)` by member email. Lead decisions recorded in `docs/progress/decisions.md`.
- **Schema & sync:** removed `areaPath` and `useIterationDates` from `schema-integrations.ts`, settings schemas/forms, and ADO client/sync; added forward migration `drizzle/0002_remove-area-and-iteration-deps.sql`; changed `DEFAULT_END_FIELD` to `'Custom.EndDate'` and made `startField`/`endField` editable in Settings `ConnectionForm`. Replaced iteration-path fallback in `mapWorkItem` so dateless/invalid-date Tasks are skipped (`workItem: null`), updated `runAzureDevOpsSync` WIQL to query dated Tasks assigned to `assigneeEmails(members)` and backfill newly-added members on manual sync/reconcile, and updated `runConnectionTest` to use `checkProject` + `queryTaskIds` (no `getIterations`). Updated MSW mock state/handlers and dev task API route to match.
- **People & Work UI:** replaced `AddPersonDialog` with shared `PersonDialog` supporting Add and Edit (requiring `Azure DevOps email` on Add/Edit and validating optional email on API updates) and added an `Edit` action in `PeopleTable` and `PeopleCards` (preserving QA-11 focus restoration and 44×44 touch targets at mobile widths). Added URL-persisted `Start date` (`from`) and `End date` (`to`) filters + `Clear dates` on `/work` (`Scheduled` tab).
- **Verified:** live read-only client + mapper check against `dev.azure.com/vidalhealth` (`Vidal International`), `tokens:check`, `typecheck`, `lint --max-warnings 0`, unit/DB PGlite tests (88 files / 791 tests, 90.85% stmts), `test:bench` (51ms), `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes < 200 kB), `pnpm audit --prod`, and full mock Playwright E2E + UI audit (`503 passed`).
- **Next:** merge `feat/ado-email-sync-and-dates` PR into `main` once CI is green, then apply `drizzle/0002_remove-area-and-iteration-deps.sql` to `capacity-planner-dev`.

## 2026-12-05 (later) · Antigravity · remove ADO `Project` field, live DB cleanup & migration (PR #35)
- **Done:** removed `project` column and Settings `Project` field (`drizzle/0003_remove-ado-project-field.sql`, `schema-integrations.ts`, `testConnectionSchema`/`saveConnectionSchema`/`connectionFormSchema`, `ConnectionForm`, `AzureDevOpsCard`, `ReplaceTokenForm`), switched ADO client to org-level `_apis/wit/wiql` and `_apis/wit/workitemsbatch` without `[System.TeamProject] = @project` or `checkProject()`, added `'System.TeamProject'` to `ADO_TASK_FIELDS` so `mapWorkItem` resolves per-item/parent links dynamically, added `title={row.title}` on truncated `WorkItemTable` titles, and fixed `resetMockDb()` busy-close rejection in `src/mocks/mock-db.ts` plus reload hydration waits in `tests/e2e/{mock-mode,work}.spec.ts`.
- **Live DB & ADO check:** applied migrations `0002` and `0003` to Neon `capacity-planner-dev`, deleted the test leave row from `My React Team`, updated `Vikram S` to `vikram.s@bfhl.in`, and verified org-level live query + mapping against `https://dev.azure.com/vidalhealth` returning 12 dated Tasks for `Shrey Varshney <shrey.varshney@bfhl.in>` (`#108677` Active `2026-12-08`–`2026-12-21` plus 11 Closed earlier in 2026).
- **Browser note:** started `pnpm dev` (port 3001; port 3000 already held by PID `50816`), but the sandboxed browser could not complete Clerk login because `https://patient-chipmunk-7678.clerk.accounts.dev` → `localhost` handshake redirect was blocked (`NAVIGATION_BLOCKED`).
- **Verified:** `tokens:check`, `typecheck`, `lint --max-warnings 0`, `vitest run --coverage`, `test:bench`, `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size`, `pnpm audit --prod`, and `pnpm e2e` (`503 passed`).

## 2026-12-05 (Phase 1 QA Stream 1) · Antigravity · ADO undated backlog sync, custom states, import & settings fixes (`fix/sync-import-and-states`)
- **Done:** fixed Phase 1 live QA issues `#1`, `#2`, `#4`, `#8`, `#9`, `#13`, and `#31` (state select `id`/`name`):
  - Sync open undated ADO Tasks to Backlog (`start: null, end: null`, excluding Done/Removed states) while keeping `StoryPoints` unmapped and auto-registering unknown ADO states (default `in_progress`) in `state_mappings`.
  - Added manual custom state creation in Settings (`Add state`), fixed state select `id`/`name` accessibility, and invalidated `['settings', 'current']`.
  - Made `/settings/import` SSR-safe with `React.lazy`, mapped Excel `Role / Skill` to `person.skills` without overwriting non-empty `role`, and improved import parsing/error feedback.
- **Decisions:** recorded Lead Decisions A1–A4 + Stream 2 edit-person safeguard note in `docs/progress/decisions.md`.
- **Verified:** `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes <= 196.39 kB), and `pnpm e2e` (`503 passed`); pushing triggers `.husky/pre-push` (`progress:check`, `tokens:check`, `typecheck`, `lint`, `test --coverage`, `test:bench`). (Note: pre-existing `pnpm audit --prod` reports 1 moderate transitive advisory on `glob@7.2.3` via `exceljs@4.4.0`.)

## 2026-12-05 (Phase 1 QA Stream 2) · Antigravity · Work items, People deactivation, Leave/Holidays CRUD & touch targets (`fix/work-people-leave-ui`)
- **Done:** fixed Phase 1 live QA issues `#5`, `#7`, `#10`, `#11a`/`#11b`, `#22`, `#23`, `#24`, `#25a`, `#26`, `#29`, `#30` (Work/People/Leave controls), and `#31` (`PersonDialog` focus close):
  - Added atomic `saveWorkItemDetails`, "Add work item" modal with optional assignee, disconnected Sync now disabled state, no stale table flash on tab switch, clarified overdue unpinned effort (`100%/day`) copy, accurate non-drag copy, and `<1100px` stacking / 44px controls.
  - Enabled deactivate/reactivate (`Active` switch + `Inactive` filter) on People, preserved optional `adoIdentity` on unlinked member edits, restored `PersonDialog` focus outside `aria-hidden`, and ensured 44px mobile search input.
  - Added leave Edit, Delete, and Approve/Reject actions, Holiday Edit and Delete actions, working-day impact preview excluding weekends/holidays, tablet/mobile row wrapping fixes on `LeaveRegister`/`HolidaysCard` (`xl:grid-cols-[2fr_1fr]`), and 44px touch targets on Leave.
- **Decisions:** recorded Lead Decisions A1–A4 + Stream 2 edit-person safeguard note in `docs/progress/decisions.md`.
- **Verified:** `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes <= 196.45 kB), and `pnpm e2e` (`503 passed`); pushing runs `.husky/pre-push` (`progress:check`, `tokens:check`, `typecheck`, `lint`, `test --coverage`, `test:bench`).

## 2026-12-05 (Phase 1 QA Stream 3) · Antigravity · Navigation More menu, Onboarding, Overview/Reports/Timeline, Settings & A11y (`fix/nav-overview-reports-a11y`)
- **Done:** fixed Phase 1 live QA issues `#6`, `#12`, `#14`, `#15`, `#16`, `#18`–`#21`, `#25b`, `#27`, `#28`, and `#30` (shell/Overview/Timeline/Settings touch targets):
  - Added mobile `More` bottom-nav sheet ([`mobile-more-sheet.tsx`](src/components/mobile-more-sheet.tsx) split via `next/dynamic` `ssr:false` to stay under the 200 kB budget) reaching `/people`, `/reports`, `/settings`, and `/settings/import` with `aria-current`, Esc/link focus restoration, and 44px targets; removed duplicate `h1` and skipped invite step in onboarding; deduplicated `Asia/Kolkata`.
  - Added `saveTeamSettings` (team rename, canonical timezone normalization, working week, hours/day, skills) with cross-org test coverage, 44px skill chips, and synced `AppearanceCard` reduce-motion feedback.
  - Distinguished quiet week-strip copy, cleaned weekend/holiday Greeting subtitles, kept `Overloaded this week` scoped to `currentWeek`, linked overloaded rows in `Needs attention` to `/timeline?person=...`, fixed Reports singular/plural grammar and rounding consistency, and fixed Timeline `PersonPanel` blank-role middots + unlinked item links.
- **Decisions:** recorded Lead Decisions A1–A4 + Stream 2 edit-person safeguard note in `docs/progress/decisions.md`.
- **Verified:** `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes <= 196.79 kB), and `pnpm e2e` (`503 passed`); pushing runs `.husky/pre-push` (`progress:check`, `tokens:check`, `typecheck`, `lint`, `test --coverage`, `test:bench`).

## 2026-12-06 · Antigravity · Fix Team load `Bars` tooltip arrow overlap (`fix/bars-tooltip-arrow`)
- **Root cause:** Radix Popper (`@radix-ui/react-popper`) renders `<TooltipPrimitive.Arrow />` (`<svg class="... size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 bg-foreground">`) with inline `style="display: block"`, which overrode Tailwind `[&_svg]:hidden` on `Bars`'s `TooltipContent` and left a white/black diamond cutting into the yellow value pill.
- **Done:** added optional `showArrow = true` prop on `TooltipContent` (`src/components/ui/tooltip.tsx`), passed `showArrow={false}` and `whitespace-nowrap` in `Bars` (`src/components/bars.tsx`), and added regression assertions in `tests/components/bars.test.tsx` and `tests/e2e/qa-walkthrough.spec.ts`.
- **Verified:** `tokens:check`, `typecheck`, `lint --max-warnings 0`, `prettier --check`, Vitest (`108` files / `880` tests + coverage + `test:bench`), `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes <= 196.89 kB), and Playwright mock audit + E2E (`456` + `49` = `505` passed) with updated dark/light Overview screenshots verified clean. Pushing triggers `.husky/pre-push`.

## 2026-12-06 · Antigravity · fix active Settings nav pill dark-mode visibility (`fix/settings-button-dark-mode`)
- **Root cause:** In [`src/components/nav-pills.tsx`](src/components/nav-pills.tsx), the desktop `Settings` `<Button asChild variant="outline">` inherited `dark:bg-input/30` and `dark:hover:bg-input/50` from shadcn's `outline` variant, whose `.dark` specificity (`0,2,0`) overrode `bg-foreground` (`bg-card` when inactive) while `text-background` stayed `#121110`, rendering the active `Settings` pill dark-on-dark in dark mode.
- **Done:** Replaced `variant="outline"` with the default `Button` variant plus `settingsButtonVariants` (`cva`), applying `bg-foreground text-background hover:bg-foreground/90 hover:text-background` when active and `bg-card text-foreground hover:bg-muted hover:text-foreground` when inactive. Added regression tests in [`tests/components/nav-pills.test.tsx`](tests/components/nav-pills.test.tsx) and [`tests/e2e/settings.spec.ts`](tests/e2e/settings.spec.ts).
- **Verified:** `tokens:check`, `typecheck`, `lint --max-warnings 0`, `vitest run --coverage` (`108` files / `879` tests), `test:bench` (`52ms`), `SKIP_ENV_VALIDATION=1 pnpm build`, `pnpm size` (all routes <= `196.84 kB`), functional E2E specs (`49 passed`), and `playwright.audit.config.ts` (`456 passed`) plus visual screenshot check on `/settings` and `/` in light and dark mode (run in an isolated worktree so the active `:3000` dev server was undisturbed).
- **Next:** open PR for `fix/settings-button-dark-mode` against `main` and merge once CI is green.

## 2026-12-07 · Antigravity · Resolve PR #40 merge conflict with `main` (`fix/settings-button-dark-mode`)
- **Done:** Merged `origin/main` (`47dea75`, PR #39 `fix/bars-tooltip-arrow`) into `fix/settings-button-dark-mode` and resolved conflicts in `docs/progress/status.md` and `docs/progress/session-log.md` by combining both entries. Checked PR #40 CI status (`tokens:check`, `typecheck`, `lint`, tests, benchmark, build, size, E2E, and Lighthouse CI passed; `pnpm audit --prod` failed due to pre-existing moderate advisory `GHSA-c6wh-w8c3-cv3g` on `glob@7.2.3` via `exceljs@4.4.0`, which also affects `main`).
- **Next:** push updated `fix/settings-button-dark-mode` so PR #40 is mergeable, and confirm how to handle the `glob@7.2.3` `pnpm audit --prod` failure if needed.

## 2026-12-08 · Antigravity · Fix production dependency vulnerabilities on `main` (`fix/prod-audit-vulnerabilities`)
- **Root cause:** `pnpm audit --prod` on `main` (`e282d1c`, after PR #40 merged) failed with 2 vulnerabilities — a newly published high-severity Zip Slip advisory on `unzipper@0.10.14` (`GHSA-2756-j7rr-9464` / `CVE-2026-59972`, patched `>=0.12.4`) and a moderate advisory on `glob@7.2.3` (`GHSA-c6wh-w8c3-cv3g`, patched `>=14.0.6`), both pulled in transitively by `exceljs@4.4.0`.
- **Done:** Added `pnpm.overrides` in [`package.json`](package.json) (`"unzipper@<0.12.4": "0.12.5"` and `"archiver-utils>glob": "14.0.8"`), refreshed `pnpm-lock.yaml`, and added `'exceljs'` to `serverExternalPackages` in [`next.config.ts`](next.config.ts) so Next.js does not Webpack-bundle `unzipper@0.12.5`'s optional `@aws-sdk/client-s3` import.
- **Verified:** `pnpm audit --prod` reports 0 vulnerabilities; `ExcelJS.stream.xlsx.WorkbookWriter` / `WorkbookReader` + `archiver-utils.file.expand` roundtrip works; `SKIP_ENV_VALIDATION=1 pnpm build` compiled cleanly (no warnings) and `pnpm size` passed (`<= 196.7 kB` gzipped); `pnpm e2e` passed (`505 passed`); pushing runs `.husky/pre-push` (`progress:check`, `tokens:check`, `typecheck`, `lint`, `test --coverage`, `test:bench`).
- **Next:** open PR for `fix/prod-audit-vulnerabilities` against `main` and merge once CI is green.

## 2026-12-09 · Antigravity · Free-tier Hobby deployment config (`chore/hobby-deploy-config`)
- **Done:** Synced `main` (`13c7f64`, PR #41 merged) and recorded lead free-tier deployment decisions in [`docs/progress/decisions.md`](docs/progress/decisions.md). Updated [`vercel.json`](vercel.json) to `"regions": ["sin1"]` (co-located with Neon Singapore `ap-southeast-1`) and daily snapshot cron only for Vercel Hobby, enabled `schedule: '*/5 * * * *'` in [`.github/workflows/cron-fallback.yml`](.github/workflows/cron-fallback.yml), and updated [`tests/lib/vercel-config.test.ts`](tests/lib/vercel-config.test.ts) and [`docs/deploy.md`](docs/deploy.md).
- **Next:** push PR against `main`, sign into Vercel, provision free Neon production DB and Vercel project, configure env vars and GitHub secrets (`DATABASE_URL_MIGRATE`, `CRON_SECRET`, `APP_URL`), run migrations, merge once CI is green, and verify smoke tests.

## 2026-12-09 → 2026-12-10 · Antigravity · Provision Neon DB, Vercel Hobby deployment, and smoke tests (PR #42)
- **Done:** Provisioned Neon free Postgres 18 project `capacity-planner-prod` (`orange-snow-97308929`, `aws-ap-southeast-1`), set `DATABASE_URL_MIGRATE` in GitHub `production` environment and `CRON_SECRET` + `APP_URL` in GitHub repo Actions, and ran `.github/workflows/migrate.yml` (`48352740325`) to apply migrations `0000`–`0003`. Created Vercel Hobby project `capacity-planner` (`https://capacity-planner-azure.vercel.app`) with 10 Production (`live`) and 3 Preview (`mock`) env vars. Merged PR #42 (`28336d0`) after green CI (`48350503798` + `48350593149`, `505` E2E tests), triggering the live deployment (`7eDRPPMx3Z66PepCVzYYELKZztEj`, region `sin1`, `/api/cron/snapshot` active).
- **Verified:** Signed-out `https://capacity-planner-azure.vercel.app` redirects cleanly to `/sign-in` with Clerk UI and no mock pill; unauthenticated cron calls return `401`; authenticated `cron-fallback.yml` dispatch runs (`48572688735` snapshot -> `{"organisations":0,"teams":0,"rows":0,"failed":0}`, `48572699817` azure-devops-sync -> `{"teams":0,"ok":0,"partial":0,"failed":0,"skipped":0,"errors":0}`) return `200`.
- **Next:** Lead signs in at `https://capacity-planner-azure.vercel.app` to verify `/onboarding` → `/onboarding/team` and app screens, then enable branch protection on `main` (`docs/contributing.md`).
