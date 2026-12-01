# Status

_Last updated: 2026-12-01 IST by Claude Code (first Claude Code session)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** design and plan complete; **build not started**.
- **Current task:** none. Next is **Task 1** of `docs/superpowers/plans/2026-11-30-stage-1a.md` (scaffold, shadcn/ui theme, Clerk sign-in, tokens pipeline, quality gates).

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- Nothing.

## Next actions
1. First Claude Code session: confirm the PROJECT MEMORY block loaded, then ask the lead to choose subagent-driven (recommended, at least for Tasks 3–13) or native, and record it in `decisions.md`.
2. Check prerequisites with the lead: Node 20+, pnpm, Git remote on GitHub (for CI and later design sync); Clerk keys and Docker/Postgres only needed for live mode.
3. Start Task 1 on branch `task-01-scaffold`.

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- Execution method (see Next actions).
- Parked decisions in design doc §16 (product ownership/IP check first).
