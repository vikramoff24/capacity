# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-01 08:11:00 IST. Trigger: edit._

- **Branch:** task-01-scaffold · **HEAD:** 54fadc2 wip: task 1 step 7 unit tests pass, live e2e pending Clerk keys
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 1: Scaffold, shadcn/ui theme and Clerk sign-in
- **First unchecked step:** **Step 8: Add code-standard tooling**: ESLint flat config with `max-lines` (300, `*.tsx`, skip blank lines and comments; `src/components/ui/**` exempt), `@types

## Uncommitted changes
```
 M docs/progress/auto-snapshot.md
 M package.json
 M playwright.config.ts
 M pnpm-lock.yaml
 M scripts/build-tokens.ts
 M src/app/layout.tsx
 M src/components/ui/badge.tsx
 M src/components/ui/button.tsx
 M src/components/ui/calendar.tsx
 M src/components/ui/card.tsx
 M src/components/ui/dialog.tsx
 M src/components/ui/dropdown-menu.tsx
 M src/components/ui/input.tsx
 M src/components/ui/label.tsx
 M src/components/ui/popover.tsx
 M src/components/ui/select.tsx
 M src/components/ui/separator.tsx
 M src/components/ui/sheet.tsx
 M src/components/ui/switch.tsx
 M src/components/ui/table.tsx
 M src/components/ui/tabs.tsx
 M src/components/ui/tooltip.tsx
 M tests/scripts/build-tokens.test.ts
?? docs/progress/auto-snapshot.md.tmp
?? eslint.config.mjs
?? src/components/query-provider.tsx
?? src/lib/query-client.ts
```

## Diff summary
```
 docs/progress/auto-snapshot.md      |   57 ++-
 package.json                        |    9 +
 playwright.config.ts                |    3 +-
 pnpm-lock.yaml                      | 2828 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++--
 scripts/build-tokens.ts             |    1 -
 src/app/layout.tsx                  |    5 +-
 src/components/ui/badge.tsx         |    4 +-
 src/components/ui/button.tsx        |    4 +-
 src/components/ui/calendar.tsx      |   13 +-
 src/components/ui/card.tsx          |    1 +
 src/components/ui/dialog.tsx        |    3 +-
 src/components/ui/dropdown-menu.tsx |    4 +-
 src/components/ui/input.tsx         |    1 +
 src/components/ui/label.tsx         |    4 +-
 src/components/ui/popover.tsx       |    4 +-
 src/components/ui/select.tsx        |    4 +-
 src/components/ui/separator.tsx     |    4 +-
 src/components/ui/sheet.tsx         |    4 +-
 src/components/ui/switch.tsx        |    4 +-
 src/components/ui/table.tsx         |    1 +
 src/components/ui/tabs.tsx          |    4 +-
 src/components/ui/tooltip.tsx       |    4 +-
 tests/scripts/build-tokens.test.ts  |    1 -
 23 files changed, 2890 insertions(+), 77 deletions(-)
```
