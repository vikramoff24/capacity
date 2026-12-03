# React Coding Standards

Team standards supplied by the lead (Vikram). They apply to all code in this repository. Non-React standards (server and API, database, integrations, logging, performance, design system, environments, dependencies, releases, review) are in `docs/engineering-standards.md`.
How this project applies them is in "Project decisions" at the end.

## Component Structure
- A component (`.tsx` / `.jsx`) should ideally not exceed **300 lines**.
- If a component grows beyond 300 lines: split UI into smaller reusable components; move business logic, state handling, API handling and utility logic into custom hooks; create separate files by responsibility (`types.ts`, `constants.ts`, `utils.ts` / `helpers.ts`, `api.ts`, `hooks.ts`, `schema.ts`, `validation.ts`, `config.ts`).
- Avoid overly large hooks as well. Hooks follow separation of concerns.

## API Handling
- Always perform API calls through `@tanstack/react-query`.
- `useQuery` for initial page data, data needed during render, cached and auto-refetched server state.
- `useMutation` for POST/PUT/PATCH/DELETE, button actions, form submissions, dependent/manual calls.
- No direct `fetch` / `axios` in components unless wrapped in query/mutation hooks.

## State Management
- Avoid unnecessary `useState`; derive from react-query, react-hook-form, props or computed values.
- Use `useRef` when re-rendering is not required, for mutable values, DOM access, previous values.
- Do not duplicate state (`const fullName = \`${firstName} ${lastName}\``, not a `useState` copy).

## Styling Standards
- Avoid inline `style` props unless absolutely necessary.
- Vidal International: CSS Modules. VI Portals: Tailwind CSS.
- Avoid hardcoded colours, spacing and typography; reuse design tokens / theme variables.

## Reusability
- Design components and functions for reuse; avoid coupling to one page.
- Extract shared logic into reusable hooks, utility functions and common components.

## Naming Conventions
- Components: `PascalCase` (in code). Hooks start with `use` (`useInvoiceData` in code, `use-invoice-data.ts` as the file — the file-naming rule wins for file names). Scoped constants, functions and variables: `camelCase`. Global constants: `UPPER_SNAKE_CASE`.
- Booleans read as questions: `isLoading`, `hasLeave`, `canEdit`, `shouldSync`. Event props are `onX`, their handlers `handleX`.

## File & Folder Naming
- All file and folder names are `kebab-case` (`invoice-details/`, `user-profile-card.tsx`, `use-invoice-data.ts`).
- Component names inside files stay `PascalCase`; TypeScript types follow standard TS naming.
- **Applies to every file and folder in the repository**: source, tests, fixtures, scripts, configs, docs, migrations and assets (`nov-2026.ts`, `2026-11-30-stage-1a.md`, `use-reduced-motion.ts`). Dots separate a name from its role (`next.config.ts`, `person-schema.test.ts`); each part is kebab-case.
- **The only exceptions are names a tool requires exactly**, and the lint rule ignores just these: Next.js route segments (`[id]`, `[[...sign-in]]`, `(app)`, `@modal`), `.github/pull_request_template.md` (GitHub only reads that name), `README.md`, `LICENSE`, `CLAUDE.md` and `SKILL.md` (Claude), `AGENTS.md` (other coding agents), and drizzle-kit migration files in `drizzle/` (it always writes `0000_<name>.sql`; we pass a kebab-case `--name`, e.g. `0000_initial-schema.sql`).

## File & Folder Structure
- Feature-based folders: `feature/{components,hooks,api,types,utils,constants,schema,validation}/` + `index.ts`.

## Performance
- Avoid unnecessary re-renders. `React.memo`, `useMemo`, `useCallback` only for measured needs.
- Avoid passing inline functions/objects to deeply nested components.

## Forms
- Prefer `react-hook-form`; keep validation schemas separate from components; no large forms in `useState`.

## TypeScript
- No `any`; strict typing; reuse and export shared types from dedicated type files.

## Code Quality
- No unused imports/variables or `console` logs before merging; no commented-out code.
- Small single-purpose functions; avoid deep nesting; no magic numbers (move to constants).

## Error Handling
- Handle API errors gracefully; meaningful fallback/error states; no silent failures.

## Imports
- Order: 1. React, 2. third-party, 3. absolute (`@/…`), 4. relative, 5. styles — groups separated by a blank line.

## General Principles
- Readable over clever; composition over monoliths; business logic outside JSX; one responsibility per component; maintainability first, then optimisation.

---

## Project decisions (how this repo applies the standards)

- **Styling:** this product uses **Tailwind CSS + shadcn/ui** (the lead's choice; the "VI Portals" rule). No CSS Modules.
- **Inline `style`:** allowed only to pass a data-driven CSS custom property, e.g. `style={{ '--bar-height': `${pct}%` }}`, consumed by a Tailwind class. Never for colours, spacing or type.
- **Data flow:** reads go through route handlers under `src/app/api/v1/` called by `useQuery` hooks; writes are server actions called by `useMutation` hooks, which invalidate query keys. Pages prefetch on the server and pass a `HydrationBoundary`, so first paint has data without a client fetch.
- **Generated code:** shadcn files in `src/components/ui/` are kebab-case already and are exempt from the 300-line rule.
- **Enforced by lint** (`pnpm lint` fails the build): `max-lines` 300 on `*.tsx`, `@typescript-eslint/no-explicit-any`, `no-console`, `no-unused-vars`, kebab-case file and folder names (`eslint-plugin-check-file`), import order groups (`eslint-plugin-simple-import-sort`), `react/forbid-dom-props` for `style` except custom properties (custom rule in `eslint/rules/style-custom-props-only.js`).

---

## Additional standards adopted for this project

These close gaps in the team standards. Each is enforced by a tool where one exists; the rest are checked in review using the PR checklist (`.github/pull_request_template.md`).

### 1. Formatting
- Prettier formats everything (`prettier-plugin-tailwindcss` sorts Tailwind classes). Nobody argues about formatting in review.
- Pre-commit (`husky` + `lint-staged`) runs Prettier and ESLint `--fix` on staged files. **Pre-push runs type-check, lint and all tests and blocks the push on any failure** (see `docs/engineering-standards.md` § Mandatory gates).

### 2. TypeScript, stricter
- `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noImplicitReturns`.
- No non-null `!` and no `as` casts except `as const` and in tests (`@typescript-eslint/no-non-null-assertion`, `consistent-type-assertions`).
- Model states with discriminated unions (`{ status: 'loading' } | { status: 'error'; error } | { status: 'ready'; data }`), never parallel booleans.
- Exhaustive `switch` over unions (`@typescript-eslint/switch-exhaustiveness-check`).
- **Validate every boundary with zod:** environment variables (`@t3-oss/env-nextjs`), route-handler responses, server-action inputs, imported files, URL search params. Types are inferred from schemas (`z.infer`), not written twice.

### 3. Complexity limits (lint)
- `complexity` ≤ 10, `max-depth` ≤ 3, `max-params` ≤ 3 (pass an object beyond that), `max-lines-per-function` ≤ 60 (components and tests exempt), `max-lines` 300 for any `.ts`/`.tsx` (generated code exempt).
- Early returns over nested `if`s.

### 4. React specifics
- **No `useEffect` for derived data or for syncing state with props.** Compute during render. `useEffect` is only for talking to things outside React (DOM, timers, subscriptions), with cleanup.
- **Filters, tabs, selected person and month live in the URL** (`nuqs`), so views are shareable, survive refresh and the back button works. Not in `useState`.
- `key` is a stable id, never an array index, for lists that can change.
- Server components by default; `'use client'` only on leaves that need interactivity.
- Heavy client-only pieces (charts, confetti) load with `next/dynamic`.
- Variants through `cva` + `cn()`, never string-concatenated class names. No arbitrary Tailwind values (`w-[13px]`) except for data-driven custom properties.

### 5. Data and react-query
- One query-key factory (`src/lib/query-keys.ts`); keys are arrays starting with the feature name.
- Every `useMutation` declares which keys it invalidates; optimistic updates only with a rollback in `onError`.
- No `fetch` in `useEffect`, ever.
- Dates go over the wire as `YYYY-MM-DD` strings in the team timezone; never `new Date('2026-11-10')` (that parses as UTC midnight). Use `date-fns`/`date-fns-tz` helpers from `src/engine/calendar.ts`.

### 6. Feature boundaries
- A feature imports another feature only through its `index.ts` (`no-restricted-imports` with patterns `@/features/*/*`).
- `src/engine` imports nothing from React, Next, the database or features (`no-restricted-imports` scoped to `src/engine/**`).
- No import cycles (`import/no-cycle`).

### 7. Error handling, deeper
- Every route has `error.tsx` (friendly message + Retry) and `loading.tsx`; `not-found.tsx` at the app level.
- Server actions return `{ ok: true, data } | { ok: false, error }`; they never throw raw errors to the client and never return stack traces.
- Unexpected errors are logged through one `logger` module (no `console`); in production it reports to an error tracker (Sentry), added when the app is hosted.
- User-facing error copy says what happened and what to do next ("Couldn't save the dates. Check your connection and try again."), never codes.

### 8. Accessibility (WCAG 2.2 AA)
- `eslint-plugin-jsx-a11y` (recommended config) is an error, not a warning.
- Every Playwright e2e page check runs `@axe-core/playwright` and fails on any serious or critical violation.
- Text contrast ≥ 4.5:1 (3:1 for 24px+), visible focus ring on every interactive element, everything reachable by keyboard, touch targets ≥ 44px, colour never the only signal (status chips also carry a word).
- Animations respect `prefers-reduced-motion` and the in-app Reduce motion setting.

### 9. Security
- Every server action and route handler calls `requireOrg()` first and scopes every query to that organisation; a test proves cross-organisation access fails for each.
- Secrets only in server env vars; only `NEXT_PUBLIC_*` reaches the browser, and the env schema forbids secrets there.
- No `dangerouslySetInnerHTML`. Uploaded files are size-limited (`MAX_IMPORT_BYTES = 5 MB`) and parsed on the server.
- `pnpm audit --prod` runs in CI; dependencies are updated weekly (Renovate).

### 10. Testing
- **Engine (business logic):** unit tests first (TDD); coverage ≥ 95% lines and branches on `src/engine/**` and `src/import/**`, enforced in CI.
- **Components:** React Testing Library, queried by role and accessible name (`getByRole('button', { name: 'Save leave' })`), never by class or test id unless there's no accessible name.
- **Critical flows:** Playwright e2e with the seeded November data and `APP_TODAY=2026-11-10`.
- **Every bug fix starts with a failing test** that reproduces it.
- Tests are deterministic: no real clock (use `APP_TODAY` / fake timers), no network, no shared state between tests.

### 11. Git, PRs and CI
- Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`), checked by `commitlint`.
- Small PRs (aim < 400 changed lines) with the PR template checklist ticked.
- CI on every PR: install → type-check → lint → unit tests with coverage → build → e2e with axe. Main is protected; merge only when green and reviewed.
- `TODO` comments must reference a ticket (`TODO(CAP-123): …`).

### 12. Documentation
- Every exported function in `src/engine` and `src/import` has a one-line JSDoc saying what it returns and the rule it implements (with the spec section).
- Decisions that are hard to reverse get a short ADR in `docs/adr/` (one page: context, decision, consequences).
