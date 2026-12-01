# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-02 00:32:55 IST. Trigger: edit._

- **Branch:** task-09-ado-csv-import · **HEAD:** 0e9371e chore: merge main into task 9
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 10: Data access layer: reads, writes, query hooks and seed
- **First unchecked step:** **Step 1: Write failing tests:** after seed, `loadEngineInput(...)` deep-equals `nov2026` (ignoring ids); `updateWorkItem` with `end < start` returns `{ ok: fal

## Uncommitted changes
```
 M docs/progress/auto-snapshot.md
UU docs/progress/decisions.md
UU docs/progress/session-log.md
UU docs/progress/status.md
M  docs/superpowers/plans/2026-11-30-stage-1a.md
A  src/app/api/cron/snapshot/route.ts
M  src/db/organisations.ts
A  src/db/period-source.ts
UU src/db/scoped.ts
A  src/db/snapshots.ts
M  src/engine/period.ts
A  src/engine/snapshot.ts
A  src/lib/today.ts
A  src/server/snapshot-job.ts
A  tests/db/period-source.test.ts
A  tests/db/snapshot-fixture.ts
A  tests/engine/snapshot.test.ts
A  tests/lib/today.test.ts
A  tests/server/snapshot-cron.test.ts
?? docs/progress/auto-snapshot.md.tmp
```

## Diff summary
```
 docs/progress/auto-snapshot.md                |  52 ++++++++++++++++++-----
 docs/progress/decisions.md                    |   1 +
 docs/progress/session-log.md                  |   1 +
 docs/progress/status.md                       |   4 ++
 docs/superpowers/plans/2026-11-30-stage-1a.md |   6 +--
 src/app/api/cron/snapshot/route.ts            |  20 +++++++++
 src/db/organisations.ts                       |   9 ++++
 src/db/period-source.ts                       |  43 +++++++++++++++++++
 src/db/scoped.ts                              |  50 +++++++++++++++++++++-
 src/db/snapshots.ts                           |  46 ++++++++++++++++++++
 src/engine/period.ts                          |  31 +++++++++-----
 src/engine/snapshot.ts                        | 109 +++++++++++++++++++++++++++++++++++++++++++++++
 src/lib/today.ts                              |  35 +++++++++++++++
 src/server/snapshot-job.ts                    | 111 ++++++++++++++++++++++++++++++++++++++++++++++++
 tests/db/period-source.test.ts                | 153 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 tests/db/snapshot-fixture.ts                  |  53 +++++++++++++++++++++++
 tests/engine/snapshot.test.ts                 | 139 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 tests/lib/today.test.ts                       |  24 +++++++++++
 tests/server/snapshot-cron.test.ts            | 132 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 19 files changed, 994 insertions(+), 25 deletions(-)
```
