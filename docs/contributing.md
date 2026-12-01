# Contributing

How code gets from a laptop to `main`. The rules behind it are in `docs/react-coding-standards.md` and `docs/engineering-standards.md`; how Claude Code sessions keep their memory is in `CLAUDE.md`.

## Setup

```bash
pnpm install          # also installs the git hooks (husky, via `prepare`)
cp .env.example .env.local   # fill in the values; never commit .env files
pnpm dev              # http://localhost:3000
```

## Commands

| Command | What it does |
|---|---|
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint: standards, naming, imports, accessibility, complexity |
| `pnpm test` | Vitest, one run (`pnpm test:watch` to watch; `pnpm run test --coverage` for coverage) |
| `pnpm e2e` | Playwright in mock mode (from Task 11) |
| `pnpm test:bench` | Timing benchmarks (e.g. load grid ≤ 50 ms) on their own, without coverage, which would slow them |
| `pnpm e2e:live` | Playwright against a real Clerk dev instance (needs the Clerk keys and test user in `.env.local`) |
| `pnpm tokens` / `pnpm tokens:check` | Regenerate / check the files generated from `design/tokens.json` |
| `pnpm progress:check` | Fails if the commits being pushed change code but not `docs/progress/status.md` |
| `pnpm build` then `pnpm size` | Production build, then the 200 KB first-load JS budget per route |

## The gates

Nothing reaches `main` unchecked. The same checks run at three points:

1. **Every commit** (`pre-commit` + `commit-msg` hooks): Prettier and `eslint --fix --max-warnings 0` on the staged files (lint-staged), and the message must be a [Conventional Commit](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:` …). `wip:` is allowed for checkpoint commits on task branches; they are squashed when the task merges.
2. **Every push** (`pre-push` hook, the mandatory gate): `pnpm progress:check`, `pnpm tokens:check`, `pnpm typecheck`, `pnpm lint --max-warnings 0` all tests with coverage thresholds (95% lines and branches on `src/engine/**` and `src/import/**`), then `pnpm test:bench`. Any failure blocks the push and names the step that failed.
3. **Every push and pull request** (GitHub Actions, `.github/workflows/ci.yml`): the same checks again, plus `pnpm build`, the bundle budget, e2e in mock mode with axe (switches on when mock mode lands in Task 11), Lighthouse budgets (switches on with the Work items page) and `pnpm audit --prod`.

**`--no-verify` is not allowed.** It would only move the failure to CI, and branch protection stops the merge anyway.

## GitHub settings (set once by the lead)

On `main`, under Settings → Branches → Branch protection rules:

- Require a pull request before merging, with **1 approval**.
- Require status checks to pass before merging: the **CI** job. Require branches to be up to date.
- Do not allow force pushes or deletions. Include administrators.

## Branches and pull requests

- One branch per plan task: `task-NN-<name>` (e.g. `task-02-db-schema`), with a checkpoint commit after every plan step.
- Small pull requests (aim for under 400 changed lines) using `.github/pull_request_template.md`; tick every item.
- Update `docs/progress/status.md` in the same push as any code change (the pre-push hook checks it).
