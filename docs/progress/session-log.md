# Session log

Append a new entry at the bottom at the end of every session.

## 2026-11-30 · claude.ai · design and planning
- **Done:** analysed the Excel tracker; brainstormed and wrote the design doc (stages 1a/1b/2/3, Tasks only, effort-based load, PAT + polling, conflicts); designed 14 screens on the canvas from the reference video; wrote the stage 1a build plan; added team React standards, engineering standards, mock mode, mandatory pre-push gates, design ↔ code sync, and this progress tracking.
- **Commits:** 14eb5af … (see `git log`), last: progress tracking setup.
- **Decisions:** see `docs/progress/decisions.md` (all dated 2026-11-30).
- **Also:** added Claude Code hooks so every new session loads this memory and can't end without updating it; checkpoint routine and automatic snapshots for compaction and usage-limit cut-offs.
- **Next:** lead picks subagent-driven or native; start Task 1.
- **Handoff:** work continues in Claude Code from this repo; plan has 18 tasks (Azure DevOps read-only sync now in 1a); design references in `design/reference/`.
