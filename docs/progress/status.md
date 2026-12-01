# Status

_Last updated: 2026-12-01 IST by Claude Code (Tasks 1–7 done; Task 8 next)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** build. Subagent-driven (decisions.md). Each task is on its own branch, **stacked** on the previous one, with a PR targeting the previous branch.
- **Current task:** **Task 9** (Azure DevOps CSV import and commit) on `task-09-ado-csv-import`, branched from `task-08-excel-import`. **Task 14** runs in parallel in a worktree.

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- **Parallel work (from 2026-12-01):** independent tasks run at the same time; parallel agents work in their own git worktrees and branch from `main`. Only the main session edits status.md, session-log.md and decisions.md.
- **Task 14 (snapshots)** is running in a worktree on `task-14-snapshots` (from `main`), alongside Task 8. If the session dies: look for that branch (`git worktree list`, `git branch -a`), check its `wip:` commits and continue from the first unchecked Task 14 step.
- **Task 15a (shared UI components)** is running in a worktree on `task-15a-shared-components` (from `main`): nav pills, count-up, bars, ring, confetti, query state, reduced-motion hook. Task 15 steps stay unticked until the screens are done. If the session dies: `git worktree list`, check its `wip:` commits, and continue.
- **Dependency order from here:** 9 needs 8; 10 needs 2–9; 11 needs 10; then 12 ∥ 15; then 13 ∥ 16 ∥ 17 (13 needs 12; 17 needs 8–15); 18 last.

- **Task 8:** done on `task-08-excel-import` (`parseTrackerWorkbook` in `src/import/excel.ts`; types/zod in `src/import/types.ts`; 39 import tests). Next: review and PR to `main`. Gotcha: `pnpm lint` also lints the Task 14 worktree under `.claude/worktrees/` and fails there; use `--ignore-pattern '.claude/**'` until it's gone. **Implementer's choices, lead to confirm:** extra problem codes `unknown_status`, `duplicate_person`, `duplicate_allocation` (DB allows one allocation per person × item), `no_title`, and `ImportProblem.skipped`; unknown person → assignment keeps the item but skips the allocation, leave row skipped; unknown/blank Status → `in_progress` (On Hold → `not_started`), unknown/blank Approval → `pending`, Cancelled leave → `rejected`; Allocation % → % -formatted cells × 100, else ≤ 1 is a fraction and > 1 already a %; Leave Type containing "half" → half day on the last day, holiday name/notes "half" → half holiday; rows with the same ADO id (or same title when unlinked) merge into one item spanning all their dates, type `Assignment`; text dates are day-first (`10/11/2026`); a missing sheet or required column throws `TrackerFormatError`.
- **Task 9:** done on `task-09-ado-csv-import` (from `task-08-excel-import`): `parseAdoCsv` (`src/import/ado-csv.ts`, field readers in `ado-fields.ts` for Task 13 to reuse) and `commitImport(db, { orgId, teamId, markMissing? }, preview)` (`src/import/commit*.ts`); scoped gained `upsert`/`updateWhere`/`removeWhere` + `excluded()`. Next: review and PR (after #9). **Implementer's choices, lead to confirm:** opts gain `people` and `projectUrl` (no URL → links null); Remaining Work blank → Original Estimate; zone-less timestamps read as UTC; only ISO dates read (ADO locale formats like `11/10/2026 6:30 PM` → `bad_dates`); both dates blank → `no_dates` warning; new codes `no_id`, `duplicate_item`; titles whitespace-collapsed; Iteration Path ignored; created/updated count every matched row (all kinds); natural keys: person (team, name), Excel unlinked item (team, source, title), leave (person, from, to), holiday (calendar, date; team calendar created if none); re-import keeps app estimate/notes/links/pinned %/per-person dates when the import has none (coalesce); ADO items' allocations mirror Assigned To (others removed), Excel allocations only added/updated; empty preview flags nothing missing. Deps: `papaparse` 5.5.3, `date-fns-tz` 3.2.0.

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
- **Task 8 implementer choices** (see the Task 8 line above): new problem codes `unknown_status`, `duplicate_person`, `duplicate_allocation`, `no_title`; unknown Status → in progress, On Hold → not started; unknown Approval → pending, Cancelled → rejected; "half" in a leave type = half day on the last day; text dates read day-first; rows for the same work item merge into one item. OK?
- **Task 7 implementer choices** (flagged in decisions.md): OK?
- **Pinned + effort on one item:** pinned assignees keep their % and don't take a share of the effort. OK?
- Parked decisions in design doc §16 (product ownership/IP check first).
