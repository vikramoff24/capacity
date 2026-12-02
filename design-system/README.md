# Capacity Planner Design System

The components and tokens of the Capacity Planner app, published to the UI design canvas as a Design System
(plan Task 18). The code is the source of truth: components are changed in `src/components/**`, tokens in
`design/tokens.json`, and the design-sync skill republishes this bundle when either changes. Do not edit the
published copy on the canvas, except for tokens (the next sync turns token edits into a pull request).

## Files

`pnpm design-system:build` writes `design-system/dist/`:

| File          | What it is                                                                          |
| ------------- | ----------------------------------------------------------------------------------- |
| `index.js`    | One minified ES module for the browser. Every component is a named export.          |
| `index.css`   | Tailwind, the tokens as CSS variables, the shadcn mapping and the motion keyframes. |
| `tokens.json` | A copy of `design/tokens.json`.                                                     |
| `README.md`   | This file.                                                                          |

## Bundle format (assumption)

The plan says to follow the canvas Design System type's component-bundle instructions
(`design-system-components.md`). That file was not available when the bundle was built, so the format is an
assumption, to check at the first sync and adjust in `design-system/build.ts` if the type wants something else:

- **One ES module**, `index.js`, target ES2022, minified, no source maps, no code splitting.
- **React is external.** The module imports `react`, `react/jsx-runtime` and `react-dom` by bare name; the page
  must provide them (an import map pointing at React 19, the version the app uses). Everything else (Radix,
  motion, lucide, class-variance-authority, tailwind-merge, next-themes, sonner, react-day-picker) is inside.
- **Styles are a separate file**, `index.css`, loaded with a `<link>`. Components use Tailwind classes, so they
  render unstyled without it.
- **Fonts are not bundled.** Load Outfit 300, 400, 500 and 600 (for example from Google Fonts). `index.css`
  sets `--font-outfit: 'Outfit'`.
- **Themes:** light is the default; add the class `dark` to an ancestor (usually `<html>`) for dark.

```html
<script type="importmap">
  {
    "imports": {
      "react": "https://esm.sh/react@19.2.9",
      "react/jsx-runtime": "https://esm.sh/react@19.2.9/jsx-runtime",
      "react-dom": "https://esm.sh/react-dom@19.2.9",
      "react-dom/client": "https://esm.sh/react-dom@19.2.9/client"
    }
  }
</script>
<link rel="stylesheet" href="index.css" />
<script type="module">
  import { createElement as h } from 'react';
  import { createRoot } from 'react-dom/client';
  import { Card, Ring } from './index.js';
  createRoot(document.getElementById('root')).render(
    h(Card, { className: 'p-6' }, h(Ring, { value: 0.61, label: 'Team load' })),
  );
</script>
```

## Components

Shared components (from `src/components/`):

| Export                                      | Use                                                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Bars`                                      | Bar chart for team load. `items: { id, label, name?, value 0..1, highlight?, tip }[]`. Unhighlighted bars are striped; each bar has a tooltip. Bars grow in on mount. |
| `Ring`                                      | Progress ring with a count-up figure. `value` 0..1, `label`.                                                                                                          |
| `CountUp`                                   | A number that counts up to `value`. `suffix?`, `decimals?`.                                                                                                           |
| `Confetti`                                  | A one-off burst whenever `trigger` changes.                                                                                                                           |
| `HealthChip`, `healthChipVariants`          | A work item's health as a pill: `item: { health, reasons }`. Overdue yellow, at risk ink, overloaded orange, on track quiet, no dates dashed.                         |
| `FilterChips`                               | A row of pill toggles with counts. `label`, `chips: { value, label, count? }[]`, `value`, `onChange`.                                                                 |
| `InitialsAvatar`                            | Round initials. `initials`, `size: 'sm' \| 'lg'`, `tone: 'brand' \| 'quiet'`.                                                                                         |
| `FormField`                                 | Labelled input with `error?` and `hint?`; takes every `<input>` prop.                                                                                                 |
| `PanelCard`, `PanelSkeleton`                | Rounded card with `title`, `aside`, `action`, `tone` (`card`/`hero`), staggered `card-in` entry (`index`); skeleton for loading.                                      |
| `ChoicePills`                               | Single-choice pill group (radio semantics) for small option sets, e.g. leave type, report range.                                                                      |
| `Field`, `controlClass`                     | Form label + error + hint wrapper for any control; `controlClass(tone)` styles native inputs and selects.                                                             |
| `NavPillIndicator`                          | The sliding active pill behind the nav. `place: 'top' \| 'bottom'`, `className`.                                                                                      |
| `QueryState`                                | Loading, error and empty states around a TanStack Query result. `query`, `empty`, `children(data)`.                                                                   |
| `ThemeToggle`                               | Light / dark switch (needs a `next-themes` `ThemeProvider` above it).                                                                                                 |
| `ReducedMotionProvider`, `useReducedMotion` | Turns count-ups, confetti, blur and staggered entry off (also follows `prefers-reduced-motion`).                                                                      |
| `useMediaQuery`, `cn`                       | Helpers.                                                                                                                                                              |

shadcn/ui primitives (from `src/components/ui/`, restyled with the tokens): `Badge`, `Button`, `Calendar`,
`Card` (with `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`), `Dialog`,
`DropdownMenu`, `Input`, `Label`, `Popover`, `Select`, `Separator`, `Sheet`, `Skeleton`, `Toaster`, `Switch`,
`Table`, `Tabs`, `Tooltip`, each with its sub-components.

Not in the bundle, because they need Next.js, Clerk or the app's data: `NavPills`, the providers, the lazy
wrappers, the mock banner and the Clerk sign-in screens.

## Tokens

`tokens.json` groups (each becomes a CSS variable in `index.css`):

- **color** (light and dark): `background`, `card`, `foreground`, `muted`, `muted-foreground`, `border`, `hero`,
  `hero-foreground`, `hero-muted`, `brand`, `brand-foreground`, `over`, `success`, `glow`. Tailwind classes use
  the same names: `bg-card`, `text-muted-foreground`, `bg-brand`, `bg-over`.
- **radius**: `card`, `card-mobile`, `control`, `pill`.
- **space**: `page`, `gap`, `card-padding`.
- **font**: `family` (Outfit), `weights`, `display-size`, `kpi-size`.
- **shadow**: `card` (light and dark).
- **motion**: durations (`duration-fast`, `-base`, `-slow`, `-pop`, `-burst`, `-bars`, `-count-up`, `-ring`,
  `-tick-pulse`, `-tick-offset`, in ms) and easings (`ease-count`, `ease-out`, `ease-pop`).
- **breakpoint**: `app` (desktop layout and top nav at and above it, phone layout and bottom nav below).
