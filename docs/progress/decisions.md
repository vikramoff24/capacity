# Decisions

Every decision the lead makes, newest at the bottom. Format: date · decision · why (if given) · where it's applied.

| Date | Decision | Why / note | Applied in |
|---|---|---|---|
| 2026-11-30 | Build for the lead first, then other tech leads, then SaaS for other companies | Staged rollout | Design §2 |
| 2026-11-30 | Two inputs: manual entry and import (Azure DevOps first; Jira and others later) | | Design §8 |
| 2026-11-30 | Any domain, not only software teams | Product must generalise | Design §2, §5 |
| 2026-11-30 | Plan in days now; hours later | | Design §5.1 |
| 2026-11-30 | App must answer: who's free, who's overloaded, manager summary, is everyone on track | | Design §1, §7 |
| 2026-11-30 | On-track info comes from the ticket (updated after standup); state mirrors Azure DevOps exactly | | Design §5.3, §8.1 |
| 2026-11-30 | Two-way sync with Azure DevOps | | Design §8.1 |
| 2026-11-30 | Approach A: one full-stack web app (Next.js + TypeScript + Postgres) | | Design §4, §10 |
| 2026-11-30 | Stage 1 plans with Azure DevOps **Tasks only** | | Design §8.1 |
| 2026-11-30 | Team members don't log in during stage 1 | | Design §9 |
| 2026-11-30 | Write-back limited to dates and assignee; state changed in Azure DevOps | No standup mode for now | Design §8.1, §14 |
| 2026-11-30 | Load is effort-based when effort is known, flat % otherwise | | Design §6 |
| 2026-11-30 | UI style from the reference video (Bento, yellow accent, motion), light + dark, web + mobile | | Canvas |
| 2026-11-30 | Team for mock data: lead Vikram; React devs Vaibhav, Shrey, Vishok, Aditiya, Yasir, Sanskar | | Canvas, `tests/fixtures/nov-2026.ts` |
| 2026-11-30 | Azure DevOps approach 1: personal access token + polling | Easiest; webhooks later, Entra ID from stage 2 | Design §8.1 |
| 2026-11-30 | Auth: Clerk | | Design §9, Plan Task 1 |
| 2026-11-30 | UI: shadcn/ui with Tailwind | | Design §10, Plan Task 1 |
| 2026-11-30 | Follow the team's React coding standards, plus the additional and engineering standards | Quality and maintainability | `docs/*standards.md` |
| 2026-11-30 | Every file and folder in the repo is kebab-case (tool-required names excepted) | | Standards, lint |
| 2026-11-30 | Mock mode via `NEXT_PUBLIC_APP_MODE=mock`, with MSW | Run and test without live data | Plan Task 11 |
| 2026-11-30 | Lint and tests mandatory before any push | | Pre-push hook, CI, branch protection |
| 2026-11-30 | Design ↔ code kept in sync (tokens both ways, components code → canvas, screens canvas → PRs + "As built") | | Plan Task 16 |
| 2026-11-30 | Parked: ownership/IP, IT approval, deployment, onboarding, PWA, full export, notifications, next-stage plans, SaaS business, success measures | Decide later | Design §16 |
| 2026-11-30 | Track all work across sessions in `docs/progress/` with `CLAUDE.md` routine | Work happens in multiple sessions | `CLAUDE.md`, Plan Task 1 |
| 2026-11-30 | Every Claude Code session is new; it must always know previous sessions | Memory lives in the repo, loaded and enforced by hooks | `CLAUDE.md`, `.claude/settings.json`, `scripts/claude-hooks/` |
| 2026-11-30 | Guard against losing progress when context or usage limits end a session | Checkpoint after every step; automatic snapshot hooks; branch per task | `CLAUDE.md`, `scripts/claude-hooks/snapshot.sh` |
| 2026-11-30 | Azure DevOps PAT + polling moves into stage 1a (read-only); write-back, conflicts, webhooks stay in 1b | Synced items' dates/state/assignee read-only in the app until 1b | Plan Tasks 12–13, 16–17; Design §2, §8.1 |
| 2026-11-30 | Design canvas and the reference video always available to every session | Reference video, key frames and a visual/motion spec in `design/reference/`; read before any UI work | `CLAUDE.md`, SessionStart hook |
| 2026-12-01 | Execution method: subagent-driven (fresh subagent per task, reviewed and checkpointed by the main session) | Keeps the main context lean across 18 tasks; plan recommends it | Stage 1a plan, all tasks |
| 2026-12-01 | Flat and pinned allocation % applies to what the person has available that day: daily load = pct/100 × available(d). A 100% allocation on a half day is 0.5, not an overload | Half holidays, half-day leave and part-time capacity shouldn't create false overloads | `src/engine/load.ts` (Task 5) |
| 2026-12-01 | An effort-based item with several assignees shares its remaining effort by available days: rate = remaining ÷ (sum of all assignees' available days in their windows from max(today, start)); each person's daily load = rate × available(d). The item's total load equals its remaining effort | No double counting; whoever has more free days carries more | `src/engine/load.ts` (Task 5) |
| 2026-12-01 | **Implementer's choice (Task 7), lead to confirm:** `periodSummary` and `freeDays` take the range as one `{ from, to }` object (`Period`) instead of two date parameters | Standards cap functions at 3 parameters | `src/engine/period.ts` (Task 7) |
| 2026-12-01 | **Implementer's choice (Task 7), lead to confirm:** Period `leave` counts each day's approved leave only up to what the person would have worked that day (working-day value × capacity %), so `working − leave = available` holds for part-timers too | A 50% person's full day off removes 0.5 days, not 1 | `src/engine/period.ts` (Task 7) |
| 2026-12-01 | **Implementer's choice (Task 7), lead to confirm:** Utilisation is 0 when available is 0 (never NaN or Infinity); `free` is summed per day, so an overloaded day adds 0 free rather than reducing other days | Report tiles must always show a number; free time on Monday isn't cancelled by overload on Tuesday | `src/engine/period.ts` (Task 7) |
| 2026-12-01 | Run independent plan tasks in parallel (each parallel agent in its own git worktree, branched from `main`, with its own PR); at most 2–3 at a time | Lead asked to speed up development; the dependency order limits useful parallelism | Tasks 8 ∥ 14 now; 12 ∥ 15 and 13 ∥ 16 ∥ 17 later |
| 2026-12-01 | Start the frontend early: Task 15's data-independent shared components (nav pills, count-up, bars, ring, confetti, query state, reduced-motion hook) are built now as a third parallel agent, on `task-15a-shared-components`; the screens still wait for Tasks 10–11 | Shortens the critical path; screens become mostly assembly once mock mode exists | Task 15 (part a) |
| 2026-12-01 | Claude works autonomously and makes the most of subagents: as many independent tasks in parallel as the dependencies allow, each agent in its own worktree; the main session reviews, pushes and opens PRs | The lead asked for it | All remaining tasks |
| 2026-12-03 | Design sync (Task 18 publish step, branch `design-record-sync`, the "Capacity Planner" Design System artifact, canvas changes) is **paused indefinitely** | The lead's instruction: no work on it until the lead says so | `design-record-sync`, design-sync skill, canvas |
| 2026-12-03 | Hand over to a fresh session, possibly a different coding agent; `docs/handover.md` (state + fixes analysis) and `AGENTS.md` (agent-neutral rules) added; `AGENTS.md` joins the naming exceptions | The lead wants to start everything in a new session | `docs/handover.md`, `AGENTS.md`, `eslint.config.mjs` |
| 2026-12-03 | Add `‹ ›` week navigation (QA-15) to Overview in stage 1a | Lead confirmed (`work on 1 and 2`); shifts week strip, capacity ring and away card via `?week=YYYY-MM-DD` while keeping top-level KPIs, free next 2 weeks, team load and needs attention anchored to `today` | Overview view builder, API, loader and `WeekStrip` |
| 2026-12-04 | Clerk sign-up access mode changed from Restricted (Invite-only) to **Open** (`Access mode: Open`, in-app `/sign-up`, `<UserButton />` header menu) | Lead decision for self-serve sign-up and account sign-out | `src/app/sign-up/[[...sign-up]]/page.tsx`, `src/components/user-menu.tsx`, `src/middleware.ts`, `docs/deploy.md` |
| 2026-12-04 | Local/dev Postgres uses Neon (`capacity-planner-dev`, AWS `ap-southeast-1` Singapore) | `ap-south-1` (Mumbai) is unavailable in Neon's AWS region picker | Local `.env.local`, Neon dev project |
| 2026-12-05 | Remove Azure DevOps Area Path and Iteration Path dependencies; sync Tasks only when both Start and End dates are set (default `Microsoft.VSTS.Scheduling.StartDate` + `Custom.EndDate`, ignoring dateless Tasks) and matched by team members' Azure DevOps email IDs; require Azure DevOps email on Add & Edit person; add Start/End date-range filter on Work items | Lead decision after verifying live `vidalhealth` (`Vidal International`) Tasks span multiple areas/iterations and use `Custom.EndDate` in the Task form right-side panel | `drizzle/0002_remove-area-and-iteration-deps.sql`, `src/integrations/azure-devops/*`, `src/features/settings/*`, `src/features/people/*`, `src/features/work-items/*` |
| 2026-12-05 | Remove Azure DevOps `Project` field; query `_apis/wit/wiql` and `_apis/wit/workitemsbatch` org-wide and resolve per-item URLs from `System.TeamProject` | Lead decision: connection takes only Organisation URL + PAT + date fields regardless of signed-in user | `drizzle/0003_*`, `src/integrations/azure-devops/*`, `src/features/settings/*`, `src/mocks/azure-devops/*` |
| 2026-12-05 | Keep `nov2026` mock fixtures strictly isolated for `pnpm e2e` / automated tests; in live Neon DB (`My React Team`), clear sample leave/work items, keep/update `Vikram S` (`vikram.s@bfhl.in`), add `Shrey Varshney` (`shrey.varshney@bfhl.in`), and sync all dated Tasks (Active + Closed) from Azure DevOps as source of truth | Lead decision (`AskQuestion` A1–A3 on 2026-12-05) | Live Postgres `My React Team` / `Frontend`, `src/db/seed.ts`, `src/mocks/mock-db.ts` |
