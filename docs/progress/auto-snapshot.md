# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-01 21:56:18 IST. Trigger: edit._

- **Branch:** task-09-ado-csv-import · **HEAD:** f0e2b8d wip: task 9 step 2 failing commit tests
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 10: Data access layer: reads, writes, query hooks and seed
- **First unchecked step:** **Step 1: Write failing tests:** after seed, `loadEngineInput(...)` deep-equals `nov2026` (ignoring ids); `updateWorkItem` with `end < start` returns `{ ok: fal

## Uncommitted changes
```
M  docs/progress/status.md
M  docs/superpowers/plans/2026-11-30-stage-1a.md
M  src/db/scoped.ts
A  src/import/ado-csv.ts
A  src/import/ado-fields.ts
A  src/import/commit-context.ts
A  src/import/commit-work-items.ts
A  src/import/commit.ts
M  src/import/tracker-assignments.ts
M  src/import/types.ts
M  tests/db/scoped.test.ts
M  tests/db/test-db.ts
M  tests/import/ado-csv.test.ts
M  tests/import/commit.test.ts
?? docs/progress/auto-snapshot.md.tmp
```

## Diff summary
```
 docs/progress/status.md                       |   2 +-
 docs/superpowers/plans/2026-11-30-stage-1a.md |   6 ++---
 src/db/scoped.ts                              |  77 +++++++++++++++++++++++++++++++++++++++++++++++++++++-
 src/import/ado-csv.ts                         | 221 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 src/import/ado-fields.ts                      | 118 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 src/import/commit-context.ts                  |  62 ++++++++++++++++++++++++++++++++++++++++++++
 src/import/commit-work-items.ts               | 171 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 src/import/commit.ts                          | 164 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 src/import/tracker-assignments.ts             |   2 ++
 src/import/types.ts                           |  17 +++++++++---
 tests/db/scoped.test.ts                       |  34 +++++++++++++++++++++++-
 tests/db/test-db.ts                           |   2 +-
 tests/import/ado-csv.test.ts                  |   6 +++--
 tests/import/commit.test.ts                   |  22 ++++++++++++++++
 14 files changed, 892 insertions(+), 12 deletions(-)
```
