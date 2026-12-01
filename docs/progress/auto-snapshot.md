# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-01 19:38:18 IST. Trigger: edit._

- **Branch:** task-02-db-schema · **HEAD:** 1f65519 docs(progress): start task 2 (subagent-driven)
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 2: Database schema and org scoping
- **First unchecked step:** **Step 1: Write failing test** `tests/db/scoped.test.ts` (PGlite + migrations): create orgs A and B, insert one person in each; `scoped(A).select(people)` retur

## Uncommitted changes
```
 M docs/progress/auto-snapshot.md
 M package.json
 M pnpm-lock.yaml
?? docs/progress/auto-snapshot.md.tmp
?? tests/db/
```

## Diff summary
```
 docs/progress/auto-snapshot.md |  11 +-
 package.json                   |   4 +
 pnpm-lock.yaml                 | 670 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++-
 3 files changed, 681 insertions(+), 4 deletions(-)
```
