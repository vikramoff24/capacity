# Status

_Last updated: 2026-12-01 IST by Claude Code (first Claude Code session)_

> **Corrected 2026-12-01:** the claude.ai session's commits (14eb5af …) never reached this repo; it had no commits and an empty GitHub remote. The files were committed as one baseline commit on `main`.

## Where we are
- **Stage:** 1a (single user; read-only Azure DevOps sync with the lead's PAT + 5-minute polling; runs fully in mock mode).
- **Phase:** design and plan complete; **build not started**.
- **Current task:** **Task 1** on branch `task-01-scaffold` (subagent-driven; started 2026-12-01). Plan:  of `docs/superpowers/plans/2026-11-30-stage-1a.md` (scaffold, shadcn/ui theme, Clerk sign-in, tokens pipeline, quality gates).

## Done
- Excel tracker analysed (workbook bugs listed in the design doc §1).
- Design doc approved, including Azure DevOps approach 1 (personal access token + polling), Tasks only, write-back of dates and assignee, effort-based load.
- UI design: 14 screens on the canvas (web + mobile, light + dark), with token-expiry, stopped-sync and conflict states.
- Standards: React coding standards (team + additions), engineering standards, PR template.
- Build plan: 18 tasks, including mock mode with MSW (Task 11), Azure DevOps connection and read-only polling sync (Tasks 12–13) and design ↔ code sync (Task 18).
- `design/tokens.json` created from the canvas values.
- Session memory: `CLAUDE.md`, `docs/progress/`, and Claude Code hooks (`SessionStart` prints this file, the last session and decisions; `Stop` blocks ending a session until this file is updated), plus checkpoints after every plan step and an automatic snapshot (`auto-snapshot.md`) rewritten after every edit, before compaction and at session end, so a usage-limit cut-off loses at most the current step.

## In progress
- Task 1 delegated to a subagent, Step 1 onward. It ticks steps and commits a `wip:` checkpoint after each one. Next action if the session dies: `git log` on `task-01-scaffold`, then continue from the first unchecked Task 1 step.
- Clerk keys are not set up yet, so the live sign-in e2e (Step 7, `--project live`) is written but can't run until the lead adds a Clerk dev instance and test user.
- Task 1 Step 1 done (Next 15.5.29, React 19.2.9, Tailwind 4.1, shadcn new-york components, next-themes, Outfit, Vitest 5, Playwright). Next: Step 1b tokens pipeline. Gotcha: shadcn 4 CLI wrote `from "cn"` for the `@/lib/cn` utils alias; fixed by sed, re-check after any `shadcn add`.
- Task 1 Step 1b done: `scripts/build-tokens.ts` (pnpm tokens / tokens:check) generates `src/styles/tokens.generated.css` (colours unprefixed as shadcn names, other tokens as `--token-*`) and `src/lib/tokens.generated.ts`; `globals.css` maps shadcn vars onto them. Generated files are in `.prettierignore` so formatting never makes tokens:check fail. Next: Step 2 Clerk.
- Task 1 Step 2 done (code part): Clerk v7 (`@clerk/nextjs` 7.10.11). Deviation: Clerk Core 3 moved themes to `@clerk/ui/themes` and renamed `baseTheme` → `theme`, so `@clerk/ui` is used instead of `@clerk/themes`. `ClerkProvider` (server, root layout) gets the light appearance; the dark base theme is applied per Clerk component through `useClerkAppearance()` (needs the client-resolved theme). Dashboard settings are listed under Open questions. Next: Step 3 auth unit test.
- Task 1 Step 3 done: `tests/server/auth.test.ts` written (mocks `@clerk/nextjs/server`, `next/navigation`, `@/db/organisations`). Next: Step 4 run it (expect FAIL).
- Task 1 Step 4 done: auth test fails (no `src/server/auth.ts` yet). Next: Step 5 implement requireOrg, toOrgName, onboarding page, ensureOrganisation stub.
- Task 1 Step 5 done: `requireOrg`/`toOrgName` in `src/server/auth.ts` (org name via `clerkClient().organizations.getOrganization`, wrapped in React `cache` so once per request), `/onboarding` with `<CreateOrganization afterCreateOrganizationUrl="/">`. `src/db/organisations.ts` is a **stub** that throws until Task 2 (Task 2 should look the org up before calling Clerk for the name, if that saves a call). `/` does not call `requireOrg()` yet (it would hit the stub). Next: Step 6 live e2e.
- Task 1 Step 6 done: `tests/e2e/live/sign-in.spec.ts` + `global.setup.ts` (`clerkSetup`), Playwright projects `live-setup` → `live`; `playwright.config.ts` loads `.env.local`. Added `ThemeToggle` (aria-label "Toggle theme") on `/`. Next: Step 7 run `pnpm vitest` (live e2e can't run until Clerk keys exist).
- Task 1 Step 7: `pnpm vitest` PASS (11 tests). **Live e2e pending Clerk keys** — `pnpm playwright test --project live sign-in` not run; run it once the lead adds the keys + test user to `.env.local`. Next: Step 8 ESLint standards tooling, QueryProvider, query-client.
- Task 1 Step 8 done: `eslint.config.mjs` (Next compat + max-lines/no-any/no-console/check-file/simple-import-sort), `QueryProvider` + `src/lib/query-client.ts`. Gotchas: check-file's built-in KEBAB_CASE rejects names starting with a digit (`2026-11-30-…md`) and its NEXT_JS_APP_ROUTER_CASE rejects `[[...sign-in]]`, so the config uses custom globs (`KEBAB`, `APP_ROUTER_CASE`, dot-folders `.claude`/`.github` allowed). Non-JS files (md/json/css/yml/sql/html/sh) are name-checked via check-file's processor. Next: Step 9 lint test.
- Task 1 Step 9 done: `tests/lint/standards.test.ts` (ESLint `lintText` on virtual paths; custom rule id `local/style-custom-props-only`). Next: Step 10 run (FAIL), add `eslint/rules/style-custom-props-only.js`, run (PASS), `pnpm lint` clean.
- Task 1 Step 10 done: lint test failed, then `eslint/rules/style-custom-props-only.js` (CommonJS; looks through `as`/`satisfies`, so shadcn's sonner passes) — 6/6 pass and `pnpm lint` is clean. Next: Step 11 quality gates (stricter ESLint, Prettier, husky, commitlint with `wip` allowed, check-progress, env.ts, logger, motion, format, CI, contributing, renovate, size-limit, Lighthouse).
- Task 1 Step 11 done: stricter ESLint (type-aware `switch-exhaustiveness-check`, a11y as errors, complexity limits, `no-restricted-imports` for features/engine), Prettier, husky (pre-commit lint-staged, commit-msg commitlint with `wip` type, pre-push gate), `scripts/check-progress.ts` + test, `src/env.ts` (validated from `next.config.ts`; `SKIP_ENV_VALIDATION=1` skips it — vitest sets it, CI sets it job-wide), logger (+ `x-request-id` in middleware), motion, format, coverage thresholds, CI, Renovate, size-limit, Lighthouse CI, `docs/contributing.md`, nuqs adapter. Gotchas: (1) pnpm 9 rejects `pnpm test --run`/`--coverage` (unknown options), so `test` is `vitest run` and the hook/CI use `pnpm run test --coverage`. (2) CI e2e steps are skipped via `if: hashFiles('src/mocks/mode.ts') != ''` and switch on automatically in Task 11; Lighthouse likewise on `src/app/(app)/work/page.tsx`. (3) size-limit config must be `.size-limit.mjs` (tool-mandated name, added to the lint ignore list); it reads Next's app-build-manifest for per-route first-load JS. (4) postcss pinned via `pnpm.overrides` (Next 15 ships a vulnerable 8.4.31). Next: Step 12 verify gates (commitlint rejection, pre-push to a local bare remote).
- Task 1 Step 12 done: typecheck, lint, tests pass; `git commit -m "bad message"` rejected by commitlint; push to a local bare remote (scratchpad, removed afterwards) rejected by pre-push on an untracked file with `console.log` ("pre-push: 'lint' failed"), and a clean push passed the full gate. Next: Step 13 final `feat:` commit.

## Next actions
1. Finish Task 1 (review the subagent's work against the plan and standards).
2. Lead: create a Clerk dev instance (Organizations on, sign-up Restricted, Email + Microsoft) and a test user; put the keys in `.env.local`.
3. Task 2 on `task-02-db-schema`.

## Blockers
- None for Tasks 1–16 in mock mode.
- Using the real Azure DevOps (Tasks 12–13 work in mock mode without it) waits on IT approval of the token; see design doc §16.

## Open questions for the lead
- **Clerk dashboard (Task 1 Step 2, by hand):** create a Clerk dev instance; enable Organizations; set sign-up to **Restricted** (invited emails only); enable Email + Microsoft sign-in; create a test user; put `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_TEST_USER_EMAIL`, `CLERK_TEST_USER_PASSWORD` in `.env.local` (and later as CI/Vercel secrets).
- Parked decisions in design doc §16 (product ownership/IP check first).
