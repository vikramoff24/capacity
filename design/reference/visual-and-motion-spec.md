# Visual and motion reference

The UI follows the reference video `bento-dashboard-reference.mp4` (33 s, a Bento-style HR dashboard). We copy its **style and motion**, not its content or branding: never use its product name ("Coterie"), logo, people or photos. Our screens and content are on the design canvas: https://claude.ai/artifact/WrwMfgafMcHtkSLKuync8e (reference copy in `design/canvas/`). Token values are in `design/tokens.json`.

**Read this file, look at the frames and check the canvas before building or changing any screen.** When the video, this spec and the canvas disagree: the canvas decides content and layout; this spec decides motion; `design/tokens.json` decides values.

## Frames (`frames/`)
| File | Shows |
|---|---|
| `overview-contact-sheet-01.jpg`, `-02.jpg` | One frame per second, 0–24 s |
| `people-payroll-contact-sheet-03.jpg` | 24–33 s |
| `00s-04s-load-in-and-people.jpg` | Page load-in, nav switch to People |
| `04s-08s-payroll-and-bar-hover.jpg` | Month calendar view, bar hover close-ups |
| `08s-12s-time-tracker.jpg` | Ring timer: paused → tracking |
| `12s-16s-checklist-confetti.jpg` | Checklist ticks, confetti, segmented progress |
| `16s-20s-calendar-and-accordion.jpg` | Week change, accordion open |
| `20s-24s-notifications-and-people.jpg` | Notification popover, table |
| `24s-28s-search-and-add-member.jpg` | Search filtering, new row + toast |
| `28s-33s-payroll-person-switch.jpg` | Switching person re-counts and re-fills |
| `motion-intro-0-1p6s-5fps.jpg` | Load-in sequence at 5 fps |
| `motion-ring-tracking-9s-5fps.jpg` | Ring ticks and label change at 5 fps |
| `motion-checklist-tick-12p6s-10fps.jpg` | One checklist tick at 10 fps |

## Look
- Warm cream canvas with a soft yellow glow from the bottom-right corner (radial gradient, `glow` token). Dark mode: warm near-black with a faint yellow glow.
- Large rounded cards (`radius.card` 26px, 24px on mobile), off-white, very soft two-layer shadow (`shadow.card`).
- One accent (sunflower yellow `brand`) plus near-black for emphasis; orange `over` only for over-capacity.
- One **hero card** per screen in the inverse colour (near-black in light mode, cream in dark mode) for the most important list.
- Outfit font: thin (300) for big numbers (KPIs 52px), 400 for headings, 500 for card titles, tiny grey labels (11px, `muted-foreground`, contrast ≥ 4.5:1).
- Pills everywhere: nav, filters, status chips, buttons (`radius.pill`). The active nav pill is solid ink with inverse text.
- Bento grid on desktop; on phones a single column with a floating bottom pill nav.

## Motion (all durations from `design/tokens.json` → `motion`)
Every animation below is turned off (final state shown immediately) when Reduce motion is on or `prefers-reduced-motion: reduce`.

| # | Interaction | Behaviour | Timing |
|---|---|---|---|
| 1 | Page load | Headline types in letter by letter with a blinking caret; cards fade up 10–14px from a blur, staggered | type 45 ms/char; cards `duration-slow`, `ease-out`, stagger 80 ms |
| 2 | Counters | KPIs and big numbers count up from 0 | 1,200–1,300 ms, ease-out cubic |
| 3 | Bar chart | Bars grow from the bottom; hover/focus fills the bar ink and pops a yellow value pill above it | grow 900 ms; pill `ease-pop` 350 ms |
| 4 | Ring | Arc draws to its value; tick marks near the arc's end lengthen and pulse in a wave; status label switches colour (grey "Paused" → green "Tracking") | arc 1,300 ms; tick pulse 1.4 s loop, 120 ms offsets |
| 5 | Checklist / resolve | Text strikes through, a yellow check pops in, 8 yellow dots burst outward and fade; counter and segmented progress update, percentage counts up | check `ease-pop` 350 ms; burst 700 ms |
| 6 | Week change | Calendar content slides with a blur; event chips pop in staggered | slide `duration-base`; chips +100 ms each |
| 7 | Accordion | Height expands smoothly (grid-rows 0fr → 1fr), chevron rotates | `duration-base` |
| 8 | Popover | Dark notification panel scales in from the bell's corner | `ease-pop` 350 ms |
| 9 | Nav | Active pill moves between items with a slight overshoot; page content cross-fades with a blur | `ease-pop` 350 ms |
| 10 | Table filter | Rows that stay animate to their new positions; removed rows fade; new row slides in at the top with a yellow flash; toast rises from the bottom | rows `duration-base`; flash 1.6 s; toast 2.6 s visible |
| 11 | Month grid | Day chips fade in one after another; switching person re-counts totals and re-fills bars | chip stagger 15 ms/day; bars 900 ms |
| 12 | Theme switch | Background, text and borders cross-fade | 450–500 ms |

Only `transform` and `opacity` (and `filter: blur` on entry) are animated; finish within `duration-slow` except counters, bars and the ring.

## How our screens map to the video
| Video | Our screen |
|---|---|
| "Good morning" + KPI strip + big counters | Overview header and KPIs |
| Progress bars card | Team load (utilisation per person) |
| Time tracker ring | Capacity this week |
| Dark onboarding checklist | Needs attention (overdue / at risk / overloaded) |
| Week calendar with event chips | Week strip (holidays, leave, overloads) |
| Accordion card | Away this week |
| People table with filters and Add member | People |
| Payroll month calendar + person panel | Timeline |
| Notification popover | Notifications (sync results, leave starting, overloads) |
