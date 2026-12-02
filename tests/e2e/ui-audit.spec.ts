/**
 * UI layout audit (mock mode, seeded November data): every route at 1440×900, 820×1180 and 390×844, in light
 * and dark. Checks horizontal scroll, clipped text, overlapping controls, touch targets (phones), console and
 * network errors, axe (serious/critical), and which nav shows; saves a full-page screenshot to qa-artifacts/.
 *
 * Runs under playwright.config.ts (`pnpm e2e`) and playwright.audit.config.ts. Known findings are marked
 * `test.fail()` with their id (see KNOWN_FINDINGS) so the suite stays green until each fix lands.
 */
import { expect, type Page, test } from '@playwright/test';

import {
  AUDIT_THEMES,
  AUDIT_VIEWPORTS,
  axeBlocking,
  clippedText,
  horizontalScroll,
  navPlacement,
  overlappingInteractive,
  setTheme,
  smallTouchTargets,
  type Theme,
  type Viewport,
} from './ui-audit-helpers';

const AUDIT_ROUTES = [
  '/',
  '/timeline',
  '/timeline?person=aditiya&month=2026-11',
  '/work',
  '/work?tab=backlog',
  '/work?item=98324',
  '/people',
  '/people?filter=on-leave',
  '/leave',
  '/reports',
  '/settings',
] as const;

type Check = 'hscroll' | 'clipped' | 'overlap' | 'touch' | 'console' | 'axe' | 'nav';

interface KnownFinding {
  id: string;
  check: Check;
  routes?: readonly string[];
  viewports?: readonly string[];
  themes?: readonly Theme[];
}

const TIMELINE_ROUTES = ['/timeline', '/timeline?person=aditiya&month=2026-11'];

/**
 * Findings from the QA audit of main on 2 Dec 2026 (ids as in the QA report); remove an entry when its fix
 * lands, and the check then guards against regressions.
 */
const KNOWN_FINDINGS: KnownFinding[] = [
  { id: 'QA-01', check: 'clipped', routes: TIMELINE_ROUTES, viewports: ['tablet'] },
  { id: 'QA-02', check: 'clipped', routes: ['/'], viewports: ['tablet'] },
  { id: 'QA-09', check: 'clipped', routes: ['/'], viewports: ['desktop'] },
  { id: 'QA-03', check: 'hscroll', routes: ['/'], viewports: ['phone'] },
  { id: 'QA-04', check: 'axe', routes: ['/work?tab=backlog'], viewports: ['desktop', 'tablet'] },
  { id: 'QA-10', check: 'touch', routes: TIMELINE_ROUTES, viewports: ['phone'] },
];

interface Combo {
  route: string;
  viewport: Viewport;
  theme: Theme;
}

const isKnown = (check: Check, { route, viewport, theme }: Combo) =>
  KNOWN_FINDINGS.find(
    (f) =>
      f.check === check &&
      (!f.routes || f.routes.includes(route)) &&
      (!f.viewports || f.viewports.includes(viewport.name)) &&
      (!f.themes || f.themes.includes(theme)),
  );

const slug = (route: string) => (route === '/' ? 'overview' : route.slice(1).replace(/[^a-z0-9]+/gi, '-'));

/** Waits for the page's data to be drawn (no skeletons); motion is reduced, so the layout is final. */
async function settle(page: Page) {
  // Not 'networkidle': the Overview keeps polling (sync status), so the network never goes quiet.
  await page.waitForLoadState('load');
  await expect(page.locator('main').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(500);
}

/**
 * QA-07: until Task 17 the nav links to /leave, /reports and /settings 404, and `next start` prefetches them on
 * every page (`next dev` doesn't). Drop those requests and their console lines; delete this once the pages exist.
 * Also drops the `next dev` hydration-mismatch error (known, fixed elsewhere).
 */
const UNBUILT_PREFETCH = /^HTTP 404: .*\/(leave|reports|settings)\?_rsc=/;
function withoutUnbuiltPagePrefetch(allProblems: string[]): string[] {
  // The dev-only hydration mismatch behind the "2 Issues" overlay is being fixed separately; drop it with that fix.
  const problems = allProblems.filter((p) => !p.includes('A tree hydrated but some attributes'));
  let skipped = problems.filter((p) => UNBUILT_PREFETCH.test(p)).length;
  return problems.filter((p) => {
    if (UNBUILT_PREFETCH.test(p)) return false;
    if (skipped > 0 && p.includes('Failed to load resource') && p.includes('404')) {
      skipped -= 1;
      return false;
    }
    return true;
  });
}

const CHECK_TITLES: Record<Check, string> = {
  hscroll: 'no horizontal page scroll',
  clipped: 'no clipped or overflowing text',
  overlap: 'no overlapping or covered controls (top and bottom of the page)',
  touch: 'touch targets are at least 44×44',
  console: 'no console errors or warnings and no failed requests',
  axe: 'no serious or critical axe violations',
  nav: 'the right nav for the width',
};

/** Loads the route once and runs every check; a failed test restarts the worker, so this must be cheap to redo. */
async function auditRoute(page: Page, { route, viewport, theme }: Combo) {
  const consoleProblems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      consoleProblems.push(`console.${msg.type()}: ${msg.text().slice(0, 200)}`);
    }
  });
  page.on('pageerror', (error) => consoleProblems.push(`pageerror: ${error.message.slice(0, 200)}`));
  page.on('requestfailed', (request) => {
    consoleProblems.push(`requestfailed: ${request.url()} ${request.failure()?.errorText ?? ''}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && response.request().resourceType() !== 'document') {
      consoleProblems.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  await setTheme(page, theme);
  // The first visit can be aborted while the mock service worker takes over; one retry is enough.
  const response = await page.goto(route).catch(() => page.goto(route));
  if (response?.status() === 404) return undefined;
  await settle(page);
  await page.screenshot({
    path: `qa-artifacts/screens/${slug(route)}-${viewport.width}-${theme}.png`,
    fullPage: true,
  });
  const phone = viewport.width < MOBILE_WIDTH;
  const atTop = await overlappingInteractive(page, false);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  const atBottom = await overlappingInteractive(page, true);
  await page.evaluate(() => window.scrollTo(0, 0));
  const results: Record<Check, string[]> = {
    hscroll: await horizontalScroll(page),
    clipped: await clippedText(page),
    overlap: [...new Set([...atTop, ...atBottom])],
    touch: phone ? await smallTouchTargets(page) : [],
    console: withoutUnbuiltPagePrefetch(consoleProblems),
    axe: await axeBlocking(page),
    nav: await navPlacement(page, phone),
  };
  return results;
}

/** The `app` breakpoint (design/tokens.json): narrower is the phone layout. */
const MOBILE_WIDTH = 820;

for (const route of AUDIT_ROUTES) {
  for (const viewport of AUDIT_VIEWPORTS) {
    for (const theme of AUDIT_THEMES) {
      test.describe(`audit [${route}] @ ${viewport.width} ${theme}`, () => {
        // One page load per combination; the checks fail independently.
        test.describe.configure({ mode: 'default', timeout: 90_000 });

        let results: Record<Check, string[]> | undefined;

        test.beforeAll(async ({ browser, baseURL }) => {
          const context = await browser.newContext({
            baseURL,
            viewport: { width: viewport.width, height: viewport.height },
          });
          try {
            results = await auditRoute(await context.newPage(), { route, viewport, theme });
          } finally {
            await context.close();
          }
        });

        const checks = Object.keys(CHECK_TITLES) as Check[];
        for (const check of checks) {
          if (check === 'touch' && viewport.width >= MOBILE_WIDTH) continue;
          test(CHECK_TITLES[check], () => {
            test.skip(!results, `${route} is not built yet (404)`);
            const known = isKnown(check, { route, viewport, theme });
            test.fail(Boolean(known), known?.id);
            expect(results?.[check]).toEqual([]);
          });
        }
      });
    }
  }
}
