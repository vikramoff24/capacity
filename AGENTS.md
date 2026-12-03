# Capacity Planner: instructions for coding agents

These are the same rules as `CLAUDE.md`, written for any coding agent. The product: a web app (web and mobile, light and dark) that replaces a tech lead's Excel allocation and leave tracker. It has day-level capacity, overload and on-track checks, and Azure DevOps Tasks. The lead is Vikram.

## Start of every session

1. Read `docs/handover.md` (state, fixes analysis, QA status), then `docs/progress/status.md` and the last entry of `docs/progress/session-log.md`.
2. Run `git log --oneline -10`, `git status` and `git worktree list`.
3. Continue from the first open item in `status.md` "In progress". Don't redo finished work.

## Hard rules

- **Design sync is paused by the lead.** Don't touch branch `design-record-sync`, the Design System artifact or the design canvas until the lead says to resume.
- **Never bypass git hooks** (`--no-verify` or equivalents). Pre-push runs: progress check, tokens check, typecheck, lint, tests with coverage, benchmark. CI also runs build, size, e2e (mock), Lighthouse and `pnpm audit`.
- One branch per task. PRs always target `main`, use Conventional Commits, and get merged after CI is green.
- Record every lead decision in `docs/progress/decisions.md` (date, decision, why). When the spec doesn't settle something, ask the lead instead of guessing.
- A push that changes `src/`, `scripts/`, `design-system/` or `drizzle/` must also update `docs/progress/status.md` (the hook enforces this).
- Every file and folder name is kebab-case (tool-mandated names excepted).

## Standards

- `docs/react-coding-standards.md` and `docs/engineering-standards.md`. Key limits: no `any`, no `as` or `!`, max 3 params, complexity 10, components ≤ 300 lines, zod at every boundary, `scoped(orgId)` for every query, WCAG 2.2 AA, 44px touch targets, first-load JS ≤ 200 KB per route.
- UI work: the canvas copy in `design/canvas/` decides content and layout, `design/reference/visual-and-motion-spec.md` decides motion, and `design/tokens.json` decides values. Never animate large content from `opacity: 0` (it breaks LCP).

## Running and testing

```sh
pnpm install
pnpm dev:mock                          # app on :3000, no secrets needed
pnpm typecheck && pnpm lint --max-warnings 0
pnpm run test --coverage               # unit/component (PGlite DB tests)
pnpm test:bench                        # timing benchmarks (no coverage)
SKIP_ENV_VALIDATION=1 pnpm build && pnpm size
pnpm e2e                               # Playwright, mock mode, fixed port 3101, one worker
```

- Only one `pnpm e2e` at a time (fixed port). Heavy jobs in parallel overload the machine and the DB tests time out.
- After pushing from a git worktree, check `git config --local --list` (`core.bare=false`, `core.hookspath=.husky/_`, no `user.*`). See `docs/handover.md` §3 #1.

## End of every session

Update `docs/progress/status.md` (state, exact next action, blockers, questions), append to `docs/progress/session-log.md`, then commit and push.
