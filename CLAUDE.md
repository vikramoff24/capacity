# Capacity Planner — instructions for Claude

A web app (web + mobile, light + dark) that replaces a tech lead's Excel allocation/leave tracker: day-level capacity, overload and on-track checks, Azure DevOps Tasks, later sold as SaaS. Lead: Vikram.

## Start of every session (do this before anything else)
1. Read the PROJECT MEMORY block the SessionStart hook prints (status, last session, decisions, git). If it didn't appear, run `bash scripts/claude-hooks/session-start.sh` and read the output.
2. Read the last entry of `docs/progress/session-log.md` and run `git log --oneline -10` and `git status`.
3. If the status names a current task, open that task in the plan and continue from the first unchecked step. Don't restart finished steps.
4. If anything in the status looks out of date compared with git, fix the status first and say so.

## Design references (always use them for UI work)
- **Before building or changing any screen**, read `design/reference/visual-and-motion-spec.md`, look at the frames in `design/reference/frames/` (and the video `design/reference/bento-dashboard-reference.mp4` if you can play it), and check the matching screen on the canvas (https://claude.ai/artifact/WrwMfgafMcHtkSLKuync8e; copy in `design/canvas/`).
- Precedence: the canvas decides content and layout; the spec decides motion; `design/tokens.json` decides values.
- Copy the reference's style and motion, never its branding, names or photos.

## While working
- Follow the plan in order: `docs/superpowers/plans/2026-11-30-stage-1a.md`. Tick each step (`- [x]`) in the plan as soon as it's done, in the same commit as the work.
- Follow `docs/react-coding-standards.md` and `docs/engineering-standards.md`. Lint, type-check and tests must pass before any push (the pre-push hook enforces it; never use `--no-verify`).
- Record every decision the lead makes in `docs/progress/decisions.md` (date, decision, why). Ask the lead rather than guess on anything the spec doesn't settle.
- Use mock mode (`pnpm dev:mock`) for running and testing without live data.

## Checkpoints: never lose progress to context limits or usage limits
A session can be compacted (older conversation summarised) or cut off when a usage limit is reached, with no warning and no chance to run the end-of-session routine. So:
- **Checkpoint after every completed plan step**, not only at the end: tick the step, update the "In progress" section of `docs/progress/status.md` with the exact next action and anything you'd need to remember (approach chosen, files half-done, gotchas), and commit (`wip:` commits are fine on the task branch; they are squashed when the task merges).
- **Checkpoint before anything long** (big refactor, long test run, large read) and whenever the conversation is getting long.
- Work on a branch per task (`task-01-scaffold`, `task-02-db-schema` …); never leave the only copy of work uncommitted for long.
- Keep the conversation lean: read files in parts, use subagents for broad searches, don't paste large outputs.
- `docs/progress/auto-snapshot.md` is rewritten automatically after every edit or command, before a compaction and at session end (branch, first unchecked plan step, uncommitted files, diff summary). Never edit it by hand. After a compaction or at the start of a session the SessionStart hook prints it with the status; if it shows work that `status.md` doesn't, reconcile them first.

## End of every session (or before stopping for any reason)
1. Update `docs/progress/status.md`: current task and step, what's done, what's in progress (with the exact next action), blockers, open questions for the lead.
2. Append an entry to `docs/progress/session-log.md` (newest at the bottom): date, what was done, commits, decisions, next step.
3. Commit with `docs(progress): …` and push, so the next session (on any machine) sees it. A Stop hook blocks ending the session until the status is updated, and the pre-push hook rejects pushes that change code without it.

There is no other memory between sessions: if it isn't in these files or in git, the next session won't know it.

## Where things are
- Design doc: `docs/superpowers/specs/2026-11-30-capacity-planner-design.md` (§16 lists decisions parked for later)
- Build plan: `docs/superpowers/plans/2026-11-30-stage-1a.md` (18 tasks)
- UI design: canvas https://claude.ai/artifact/WrwMfgafMcHtkSLKuync8e (reference copy in `design/canvas/`)
- Design reference video, key frames and visual/motion spec: `design/reference/`
- Design tokens: `design/tokens.json` (source of truth); design ↔ code sync state: `design/sync-state.json`
- Progress: `docs/progress/` (status, session log, decisions)
