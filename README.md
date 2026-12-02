# Capacity Planner

A web app (web and mobile, light and dark) that replaces a tech lead's Excel allocation and leave tracker:
day-level capacity, overload and on-track checks, and read-only Azure DevOps sync. Next.js, Postgres (Drizzle),
Clerk, Tailwind and shadcn/ui.

## Quick start

Needs Node 20.18+ and pnpm 9.

```sh
pnpm install
pnpm dev:mock        # http://localhost:3000, no database, Clerk or keys needed
```

Mock mode runs on in-memory demo data (November 2026) with a mock user and a simulated Azure DevOps. For the live
app, copy `.env.example` to `.env.local`, fill it in, then `pnpm db:migrate` and `pnpm dev`.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev:mock` / `pnpm dev` | Dev server in mock / live mode |
| `pnpm build`, `pnpm start` | Production build and server |
| `pnpm typecheck`, `pnpm lint` | TypeScript and ESLint |
| `pnpm test`, `pnpm test:bench` | Unit and integration tests (Vitest); timing benchmarks |
| `pnpm e2e`, `pnpm e2e:live` | Playwright in mock mode; against a real Clerk dev instance |
| `pnpm db:generate`, `pnpm db:migrate` | Write a new migration from the schema; apply migrations |
| `pnpm db:seed` | Load the demo data into a local database |
| `pnpm sync:dev` | Call the Azure DevOps sync route every 5 minutes locally |
| `pnpm tokens`, `pnpm size` | Regenerate design tokens; check the JS size budget |

The full list and the gates (pre-commit, pre-push, CI) are in `docs/contributing.md`.

## Layout

```
src/app/          routes (pages, API and cron routes)
src/features/     one folder per feature: overview, timeline, people, work-items, leave, reports, settings, imports
src/engine/       capacity calculations (pure functions, the single source for every view)
src/db/           Drizzle schema, client, scoped queries, seed
src/integrations/ Azure DevOps client and sync
src/server/       request helpers, view loaders, cron jobs
src/mocks/        mock mode: in-memory database, MSW handlers, scenarios
src/env.ts        every environment variable, validated (see .env.example)
drizzle/          forward-only SQL migrations
design/           design tokens and references
tests/            Vitest tests and Playwright e2e
```

## Docs

- `docs/deploy.md`: going live on Vercel (Clerk, Postgres, env vars, migrations, crons, rollback)
- `docs/contributing.md`: setup, commands, branches, gates
- `docs/engineering-standards.md` and `docs/react-coding-standards.md`
- `docs/superpowers/specs/2026-11-30-capacity-planner-design.md`: the design
- `docs/progress/`: status, session log and decisions
