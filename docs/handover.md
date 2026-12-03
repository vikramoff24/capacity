# Hand-over: stage 1a build, fixes analysis

_Written 2026-12-03 at the end of the first build session (Claude Code). For whoever continues: another session or a different coding agent. Read `AGENTS.md` first, then this file, then `docs/progress/status.md`._

## 1. Where things stand

- **All 18 tasks of the stage 1a plan are merged into `main`** (`docs/superpowers/plans/2026-11-30-stage-1a.md`, PRs #1–#25, #26). The app runs fully in mock mode:
  ```sh
  pnpm install
  pnpm dev:mock        # http://localhost:3000, November 2026 data, today = 10 Nov
  ```
  Screens: Overview, Timeline, Work items, People, Leave, Reports, Settings (with Import and the Azure DevOps card).
- **Open PRs at hand-over:**
  - **#27** (docs: this file, `AGENTS.md`, progress notes).
  - **#28** `fix-qa-a11y` (QA accessibility fixes, partly done).
  Merge #27, then #28, if CI is green. They don't depend on each other.
- **Pushed, not merged:** `qa-ui-audit`, the reusable layout and accessibility audit specs (see §4).
- **Paused by the lead:** the design sync (branch `design-record-sync`, local only; a private "Capacity Planner" Design System artifact on claude.ai). **Don't work on it until the lead says so.**
- **Not built yet, needed for live use:** a first-team setup step after onboarding (design doc §16.4); onboarding creates the organisation only.
- **Go-live inputs from the lead:** Clerk keys, Postgres, hosting, and the Azure DevOps PAT (see `docs/deploy.md`).

## 2. Architecture in one minute

| Layer | Where | Notes |
|---|---|---|
| Engine (pure maths) | `src/engine/` | calendar, availability, load grid, item health, period summaries, snapshots. No I/O. 100% coverage. |
| Database | `src/db/` | Drizzle + Postgres. Schema split into `schema-base/core/integrations.ts`. Every query goes through `scoped(orgId)`. Tests use PGlite (`tests/db/test-db.ts`). |
| Imports | `src/import/` | Excel tracker (`excel.ts`) and Azure DevOps CSV (`ado-csv.ts`), with an idempotent `commitImport`. |
| Azure DevOps | `src/integrations/` | AES-256-GCM token encryption; a client with retries; read-only polling sync with a lock and hourly reconcile. |
| Data access | `src/features/*/{api,actions,hooks,schema,utils}`, `src/app/api/v1/*` | Pure view builders, zod at both ends, react-query hooks, actions returning `ActionResult` (`src/lib/errors.ts`). |
| Mock mode | `src/mocks/` | `NEXT_PUBLIC_APP_MODE=mock`: in-memory PGlite, mock auth, MSW scenarios, simulated Azure DevOps. Refuses to run in production. |
| UI | `src/app/(app)/`, `src/features/*/components`, `src/components/` | shadcn/ui + Tailwind v4 + tokens from `design/tokens.json`. Every route is ≤ 200 KB first-load JS (`pnpm size`). |
| Ops | `vercel.json`, `.github/workflows/` | CI (typecheck, lint, tests, build, size, e2e, Lighthouse, audit), crons, migrations, design-sync artifacts. |

## 3. Fixes analysis: what went wrong and what fixed it

Each fix is in `main` unless marked otherwise. "Rule" is what to keep doing.

| # | Problem | Root cause | Fix | Rule |
|---|---|---|---|---|
| 1 | Commits by "Test", `core.bare=true`, git hooks switched off, junk commits pushed to a branch | Inside a git **worktree**, hooks export `GIT_DIR` and related variables. `check-progress.test.ts` inherited them in pre-push and ran git against the real repo. | `tests/setup/strip-git-env.ts` (Vitest `setupFiles`) drops every `GIT_*` variable | Never run git from tests without that setup. After any push from a worktree, check `git config --local --list`. |
| 2 | `pnpm audit` failed CI on every PR | `exceljs@4.4.0` depends on `uuid@8.3.2` (GHSA-w5hq-g745-h8pq) | `pnpm.overrides`: `uuid@<11.1.1` → `11.1.1` | Remove the override when exceljs updates. |
| 3 | Load benchmark failed at random in CI (53 ms against a 50 ms budget) | Coverage instrumentation slows the engine about 10× | Benchmarks run separately with `pnpm test:bench` | Never time code under coverage. |
| 4 | Builds failed at random: `next/font` TypeError | `next/font/google` downloads Outfit during the build | Self-hosted with `next/font/local` + `@fontsource/outfit` | No network during builds. |
| 5 | Overview LCP was 5 s in Lighthouse CI (budget 2.5 s) | The `card-in` entry animation started at `opacity: 0`, and invisible elements aren't LCP candidates | Animation is rise + blur only, no fade (LCP now about 0.76 s) | Never animate large content from opacity 0. (Motion spec #1 changed; the lead to confirm.) |
| 6 | The browser showed Team load 60% instead of 61%, and "1.5 days" instead of 11 | `CountUp` advanced only on animation frames, which pause in background tabs | A timer puts the final value in place after the animation should have ended | Never rely on rAF alone to show a final value. |
| 7 | Next dev overlay showed "2 Issues" (hydration) | The ring's tick coordinates and a tooltip's generated id differed between the server and the browser | Ticks rounded to 3 decimals; the tooltip opens only after hydration | No floating-point or random values in server-rendered markup. |
| 8 | e2e accessibility checks failed at random (`color-contrast`) | axe scanned while cards were still animating | `waitForAnimationsToSettle()` in `tests/e2e/e2e-helpers.ts` runs before every axe scan | Always settle animations before axe. |
| 9 | The theme toggle e2e test failed at random | It clicked before React hydrated, so the click was lost | The test retries the click until the class changes | Don't assume a click before hydration works under `next dev`. |
| 10 | Pushes blocked: DB test hooks timed out | The machine was overloaded (load 50–70) by 5 parallel agents running builds, e2e and PGlite | `hookTimeout` 60 s, `testTimeout` 20 s in `vitest.config.ts`; at most about 3 heavy jobs at once | Don't run many heavy agents or e2e suites in parallel. |
| 11 | `/work` was 200.3 KB, over the 200 KB budget | The work-items screen and Sync now pulled zod and schemas into first-load JS | `LazyWorkItemsScreen` (still server-rendered): 177 KB | Use per-view loaders, lazy charts and dynamic screens (status.md "Overview (Task 15b) rules"). |
| 12 | Stacked PRs "merged" but `main` didn't change | Each PR targeted the previous task branch | Every PR targets `main` | Always open PRs against `main`. |
| 13 | Parallel e2e runs collided | Mock e2e uses fixed port 3101 (Lighthouse 3200) | Each parallel run uses its own port through a temporary config | Only one `pnpm e2e` at a time, or give each run its own port. |
| 14 | Merge conflicts on every PR | Every PR edited `docs/progress/status.md` in the same place | Merge `main` into the branch and keep both sides | Merge PRs one at a time; resolve progress-doc conflicts by combining both sides. |

## 4. QA audit: findings and status

Audit run: 1440, 820 and 390 widths, light and dark, a functional walkthrough, and a canvas comparison.

| Id | Sev. | Screen | Finding | Status |
|---|---|---|---|---|
| QA-01 | major | Timeline 820 | Three columns squeeze the grid, so chips are clipped | **Fixed (#26)**: columns stack below 1280px |
| QA-02 | major | Overview 820 | Needs attention ~180px wide, titles clipped | **Fixed (#26)**: 1 / 2 (820) / 4 (1280) columns |
| QA-03 | major | Overview 390 | Horizontal page scroll (449px) | **Fixed (#26)** |
| QA-04 | major | Work, Backlog | "No dates" chip contrast on the selected row, 3.4:1 | **Fixed (#28)** |
| T17-1 | major | Leave 820 | Scroll region not keyboard-reachable | **Fixed (#28)** |
| QA-05 | minor | Timeline/Work | Mock scenario saved in localStorage not applied on reload | Open |
| QA-06 | minor | Overview | Ring range and numbers inconsistent | **Fixed (#26)**: today → Friday (lead to confirm) |
| QA-07 | minor | all | Leave, Reports, Settings returned 404 | **Fixed** by Task 17 |
| QA-08 | minor | Overview | "200%" pill overflowed the card and covered "61%" | **Fixed (#26)** |
| QA-09 | minor | Overview | Truncated text with no way to read it | **Fixed (#26)**: `title` |
| QA-10 | minor | Timeline 390 | Day cells 41×48 | **Fixed (#26)**: 45×48 |
| QA-11 | minor | People | Focus not returned after Esc on Add person | Partly fixed in #28 (wip, unverified) |
| QA-12 | minor | Overview | Ring ticks pulsed with reduced motion on | **Fixed (#26)** |
| QA-13 | minor | Timeline | Today not outlined | **Fixed (#26)** |
| QA-14 | minor | header | Canvas bell and "VK" avatar missing | **Lead decision** (no data in 1a) |
| QA-15 | minor | Overview | No ‹ › week navigation | Open: needs a week parameter on the overview view and API |
| QA-16 | minor | People 390 | Add person should be a yellow floating button | Open |
| QA-17 | minor | Timeline 390 | Mobile day card and summary line | **Fixed (#26)** |
| QA-18 | minor | copy | "React developer", "Dates · drag on Timeline or nudge here", mobile "Work" | Partly fixed in #28 (wip, unverified) |
| T17-2 | minor | Settings 390 | Week-day buttons 39×44 | **Fixed (#28)** |
| T17-3 | minor | Settings | Nav pill not current; state-mapping columns misaligned | Pill **fixed (#28)**; alignment open |
| T17-4 | minor | Reports | No "Over 100%" segment for Aditiya; summary list join | Open |

**Audit specs (`qa-ui-audit`, not merged).** `tests/e2e/ui-audit.spec.ts`, the `qa-walkthrough*` specs and `playwright.audit.config.ts` (port 3300). Before merging:
1. Merge `main` in.
2. Remove the `test.fail` marks for every finding fixed above.
3. Check that its webServer starts (the last run printed no results).
4. Make the specs pass, then open a PR.

## 5. Suggested next steps (in order)

1. Merge #27 and #28 once CI is green.
2. Finish the open QA items: QA-05, QA-16, the T17-3 alignment, T17-4, and verify QA-11 and QA-18. Then finish and merge `qa-ui-audit`.
3. QA-15 week navigation (a small API and view change) if the lead wants it.
4. The first-team setup step for live mode.
5. Go-live with the lead: `docs/deploy.md`, and run `pnpm e2e:live` once Clerk keys exist.
6. The design sync **only when the lead says to resume**.

## 6. Decisions waiting for the lead

See `docs/progress/status.md` § "Open questions for the lead". In short:
- the guesses made from the canvas in the November fixture;
- pinned % vs effort-based load;
- the import defaults;
- cloud-only Azure DevOps URLs;
- the 1280px breakpoints;
- the ring range;
- the motion spec change;
- QA-14;
- the go-live choices (Vercel plan, domain, Entra app, backups, PAT scope).

## 7. Housekeeping

- Old agent worktrees under `.claude/worktrees/` (`git worktree list`) can be removed once their branches are merged. The exceptions are `fix-qa-a11y` and `qa-ui-audit` until they're done, and `../capacity-design-sync` (paused).
- The junk local branch `fix-audit-uuid` and the junk remote branch `task-14-snapshots` can be deleted.
- Branch protection on `main` is still off (`docs/contributing.md` lists the settings).
