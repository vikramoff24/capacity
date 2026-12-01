# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-01 19:40:45 IST. Trigger: edit._

- **Branch:** task-02-db-schema · **HEAD:** dd2e27f wip: task 2 steps 1-2 failing scoped test with PGlite helper
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 2: Database schema and org scoping
- **First unchecked step:** **Step 3: Implement** schema, `drizzle-kit generate --name initial-schema`, `client.ts` (`DATABASE_URL`; tests pass a PGlite instance), `scoped.ts`.

## Uncommitted changes
```
 M docs/progress/auto-snapshot.md
 M eslint.config.mjs
 M package.json
 M src/db/organisations.ts
 M src/server/auth.ts
 M tests/server/auth.test.ts
?? docs/progress/auto-snapshot.md.tmp
?? drizzle.config.ts
?? drizzle/
?? src/db/client.ts
?? src/db/schema.ts
?? src/db/scoped.ts
```

## Diff summary
```
 docs/progress/auto-snapshot.md | 28 +++++++++++++++++++---------
 eslint.config.mjs              |  1 +
 package.json                   |  4 +++-
 src/db/organisations.ts        | 29 +++++++++++++++++++++++++----
 src/server/auth.ts             | 11 ++++++++---
 tests/server/auth.test.ts      | 23 ++++++++++++++++++++---
 6 files changed, 76 insertions(+), 20 deletions(-)
```
