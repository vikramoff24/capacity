# Status

_Last updated: 2026-12-01 IST by Claude Code (Tasks 1–6 done; Task 7 next)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** build. Subagent-driven (decisions.md). Each task is on its own branch, **stacked** on the previous one, with a PR targeting the previous branch.
- **Current task:** **Task 7** (period summaries) on `task-07-period-summaries`, stacked on `task-06-item-health`.

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- **Task 7** (subagent, 2026-12-01): all steps done on `task-07-period-summaries` (175 tests). Next: main session reviews, opens PR → `task-06-item-health`. API: `periodSummary(input, { from, to }, grid?)`, `freeDays(input, personId, { from, to })` (range object because max-params 3); part-time leave capped at working × capacity; utilisation 0 when available 0.

### Finished and reviewed (#1 is in `main`; #2–#6 merged only into their base branches, so PR #7 brings Tasks 2–6 into `main`)
| Task | Branch | PR | Tests after |
|---|---|---|---|
| 1 Scaffold, Clerk, gates | `task-01-scaffold` | #1 → main | 34 |
| 2 DB schema, `scoped()` | `task-02-db-schema` | #2 → task-01 | 52 |
| 3 Engine types, calendar, `nov2026` | `task-03-engine-calendar` | #3 → task-02 | 72 |
| 4 Availability and leave | `task-04-availability` | #4 → task-03 | 87 |
| 5 Load grid | `task-05-load-grid` | #5 → task-04 | 119 |
| 6 Item health | `task-06-item-health` | #6 → task-05 | 163 |

**Process from now on:** stacked PRs merge into their base branch, not `main` (the lead merged #2–#6 that way on 2026-12-01). Every task PR targets `main` from now on. Task 7: wait for PR #7 to merge, then open its PR against `main`.

### Notes later tasks need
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
1. Review Task 7 when the subagent reports; open its PR against `main` (after PR #7 merges), then Task 8 (Excel import).
2. Lead: merge PR #7 (Tasks 2–6 into `main`); set branch protection on `main` (`docs/contributing.md`).
3. Lead: Clerk keys (see open questions).

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- **Clerk dashboard (by hand):** create a dev instance; enable Organizations; sign-up **Restricted**; Email + Microsoft sign-in; create a test user; put the keys in `.env.local`.
- **Confirm the fixture's canvas guesses** (listed above).
- **Pinned + effort on one item:** pinned assignees keep their % and don't take a share of the effort. OK?
- Parked decisions in design doc §16 (product ownership/IP check first).
