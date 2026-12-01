# Automatic snapshot

_Written by a hook, not by hand. Time: 2026-12-01 08:19:14 IST. Trigger: edit._

- **Branch:** task-01-scaffold · **HEAD:** 9a3aaf6 wip: task 1 step 10 style-custom-props-only rule, lint passes
- **Plan:** `docs/superpowers/plans/2026-11-30-stage-1a.md`
- **First unfinished task:** Task 1: Scaffold, shadcn/ui theme and Clerk sign-in
- **First unchecked step:** **Step 11: Quality gate tooling**:

## Uncommitted changes
```
 M .gitignore
 M .prettierignore
 M docs/progress/auto-snapshot.md
 M eslint.config.mjs
 M eslint/rules/style-custom-props-only.js
 M next.config.ts
 M package.json
 M pnpm-lock.yaml
 M postcss.config.mjs
 M scripts/build-tokens.ts
 M src/app/globals.css
 M src/app/layout.tsx
 M src/app/onboarding/page.tsx
 M src/components/theme-toggle.tsx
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
 M src/components/ui/skeleton.tsx
 M src/components/ui/sonner.tsx
 M src/components/ui/switch.tsx
 M src/components/ui/table.tsx
 M src/components/ui/tabs.tsx
 M src/components/ui/tooltip.tsx
 M src/lib/query-client.ts
 M src/middleware.ts
 M tests/lint/standards.test.ts
 M vitest.config.ts
?? .github/workflows/
?? .husky/
?? .size-limit.mjs
?? commitlint.config.mjs
```

## Diff summary
```
 src/app/onboarding/page.tsx             |    2 +-
 src/components/theme-toggle.tsx         |    8 +-
 src/components/ui/badge.tsx             |   41 +-
 src/components/ui/button.tsx            |   58 ++-
 src/components/ui/calendar.tsx          |  198 +++-----
 src/components/ui/card.tsx              |   75 +--
 src/components/ui/dialog.tsx            |   87 ++--
 src/components/ui/dropdown-menu.tsx     |  123 ++---
 src/components/ui/input.tsx             |   18 +-
 src/components/ui/label.tsx             |   21 +-
 src/components/ui/popover.tsx           |   69 +--
 src/components/ui/select.tsx            |  100 ++--
 src/components/ui/separator.tsx         |   18 +-
 src/components/ui/sheet.tsx             |  109 ++--
 src/components/ui/skeleton.tsx          |   14 +-
 src/components/ui/sonner.tsx            |   32 +-
 src/components/ui/switch.tsx            |   22 +-
 src/components/ui/table.tsx             |   94 ++--
 src/components/ui/tabs.tsx              |   64 +--
 src/components/ui/tooltip.tsx           |   36 +-
 src/lib/query-client.ts                 |    3 +-
 src/middleware.ts                       |   10 +
 tests/lint/standards.test.ts            |   14 +-
 vitest.config.ts                        |   13 +
 36 files changed, 3583 insertions(+), 821 deletions(-)
```
