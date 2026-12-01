## What and why

<!-- One or two sentences. Link the task or ticket. -->

## Checklist

- [ ] Tests added or updated (bug fix: a failing test came first)
- [ ] `pnpm typecheck && pnpm lint && pnpm test` pass locally
- [ ] Loading, error and empty states handled for every new query or mutation
- [ ] Mutations invalidate the right query keys
- [ ] New server action / route handler calls `requireOrg()` and has a cross-organisation test
- [ ] No magic numbers, no `any`, no `!`, no `console`, no commented-out code
- [ ] Keyboard and screen reader checked; axe passes; works at 390px and in dark mode
- [ ] Dates handled as `YYYY-MM-DD` in the team timezone
- [ ] Copy is clear and tells the user what to do next
