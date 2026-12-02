---
name: design-sync
description: Sync the UI design canvas and the code (plan Task 18). Use when the lead says "sync design", when the daily "Design sync" scheduled task runs, or after a merge to main that changed tokens, shared components or screens. Publishes the Design System and the "As built" screenshots to the canvas, and opens pull requests for token and screen changes made on the canvas.
---

# Design sync

The canvas (https://claude.ai/artifact/WrwMfgafMcHtkSLKuync8e, `canvasSlug` in `design/sync-state.json`) and the
code must not drift. Each layer has one source of truth:

| Layer      | Source of truth                                     | Code → canvas                         | Canvas → code                          |
| ---------- | --------------------------------------------------- | ------------------------------------- | -------------------------------------- |
| Tokens     | `design/tokens.json`                                | republish the Design System           | PR updating `design/tokens.json`       |
| Components | `src/components/**`                                 | republish the component bundle        | not synced: change components in code  |
| Screens    | canvas for new designs; the running app once built | "As built" page of screenshots        | PR implementing the changed artboards  |

**Claude publishes to claude.ai with the Artifact tool. CI never does:** it cannot reach claude.ai. CI
(`.github/workflows/design-sync.yml`) only builds `design-system/dist/` and `design/as-built/` on every push to
`main`; you can download those workflow artifacts (`gh run download --name design-system` / `--name as-built`)
or build them locally with `pnpm design-system:build` and `pnpm screenshots`.

## Rules

- Never edit `design/sync-state.json` by hand. Update it in the same PR that applied a change, or, for
  publish-only actions, in a `design: record sync` PR made at the end of the run.
- Every PR keeps every gate: type-check, lint, tests, build, e2e. Never `--no-verify`.
- Copy the canvas's content and layout; motion follows `design/reference/visual-and-motion-spec.md`; values come
  from `design/tokens.json`.
- Ask the lead before anything the canvas and the spec don't settle. Record the lead's decisions in
  `docs/progress/decisions.md`.

## Procedure

1. **Read the state:** `design/sync-state.json` (`canvasVersion`, `designSystemSlug`, `designSystemVersion`,
   `tokensHash`, `componentsHash`, `lastSyncAt`).
2. **Read the canvas:** `Artifact` `action: "read"` on the canvas URL; note its current version. If
   `designSystemSlug` is set, read that Design System artifact too and save its `tokens.json` (`path:
   "tokens.json"`) to the scratchpad.
3. **Plan:**

   ```sh
   pnpm design-sync:plan --canvas-version <version> [--ds-tokens-file <scratchpad>/tokens.json]
   ```

   It prints `{ actions, now }`: the actions in the order to run them, and the repo's current `repoTokensHash`
   and `repoComponentsHash`. Leave out `--ds-tokens-file` on the first run (no Design System yet). Pass
   `--merged` or `--no-merged` to override "commits since `lastSyncAt`".
4. **Run each action in order:**

   - **`publish-design-system`** (reason `tokens` or `components`): run `pnpm design-system:build`. Publish
     `design-system/dist/` (`index.js`, `index.css`, `tokens.json`, `README.md`) as the Design System artifact:
     on the first run create it from the account's Design System type (`Artifact` `action: "quickstart"`,
     `intent: "other"`, then publish with that type's `type_url` and follow its component-bundle instructions;
     if they differ from the format in `design-system/README.md`, change `design-system/build.ts` to match and
     say so in the PR); afterwards republish to its `url`. Install it on the canvas so the Theme menu and new
     artboards use it. Record `designSystemSlug`, `designSystemVersion`, `tokensHash = now.repoTokensHash` and
     `componentsHash = now.repoComponentsHash`.
   - **`pull-tokens-from-canvas`:** write the Design System's `tokens.json` to `design/tokens.json` (keep the
     repo's formatting), run `pnpm tokens`, check the app still builds, and open a PR "design: sync tokens from
     canvas" with the token diff in the description. In that PR set `tokensHash` to the new hash.
   - **`implement-canvas-changes`** (`fromVersion` → `toVersion`): list the artboards whose files changed between
     the two versions. When `fromVersion` is `null` (first run), compare the canvas with the copy in
     `design/canvas/` instead of treating every screen as new. Implement each changed artboard in its feature's
     components, keeping every standard (`docs/react-coding-standards.md`, `docs/engineering-standards.md`) and
     test, and open one PR per screen titled "design: <screen> from canvas v<toVersion>", linking the artboard.
     Refresh the screen's file in `design/canvas/`. Set `canvasVersion = toVersion` in the last of those PRs.
   - **`publish-as-built`:** use the latest `design/as-built/*.png` (`<screen>-<width>-<theme>.png`, 1440 and 390
     wide, light and dark). Publish them as an "As built" page on the canvas, each placed next to its design
     artboard (`overview` beside `overview.dc.html`, `work-items` beside `work-items.dc.html`, and so on; see
     `design/canvas/canvas.json` for positions). Set `lastSyncAt` to now.
   - **`tokens-conflict`:** change nothing. Open a PR "design: tokens conflict" that adds the canvas's tokens
     next to the repo's (a side-by-side table of every value that differs, light and dark) and ask the lead to
     choose. The chosen side is applied in that PR; the next run then publishes or pulls as usual.
5. **Record:** commit the new `design/sync-state.json` values in the PRs above, never by hand on `main`.
6. **Report** to the lead: the actions run, links to the Design System, the "As built" page and every PR.

## First run

`design/sync-state.json` starts with null versions and `lastSyncAt: null`, so the first plan is
`publish-design-system` (tokens), `implement-canvas-changes` (`null` → current) and `publish-as-built`. Do it with
the lead (plan Task 18 Step 5).
