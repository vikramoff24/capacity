/** Shared steps for the mock-mode e2e specs (Tasks 16–17). */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

const ANIMATIONS_SETTLED_TIMEOUT_MS = 10_000;

/**
 * Waits until every finite CSS/Web animation has finished. Axe measures colour contrast on what is painted
 * now, so scanning while cards still rise out of their blur gives random `color-contrast` failures.
 * Infinite animations (spinners, pulses) are ignored.
 */
export async function waitForAnimationsToSettle(page: Page) {
  await page.waitForFunction(
    () =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    undefined,
    { timeout: ANIMATIONS_SETTLED_TIMEOUT_MS },
  );
}

/** Fails on any serious or critical axe violation (docs/react-coding-standards.md § 8). */
export async function expectNoBlockingAxeViolations(page: Page) {
  await waitForAnimationsToSettle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
  const where = (v: (typeof blocking)[number]) =>
    v.nodes
      .slice(0, 3)
      .map((n) => `${n.target.join(' ')} ${n.failureSummary ?? ''}`)
      .join(' | ');
  expect(blocking.map((v) => `${v.id}: ${v.help} — ${where(v)}`)).toEqual([]);
}

/** Puts the in-memory database and the simulated Azure DevOps back to the seeded November state. */
export async function resetMockData(page: Page) {
  const response = await page.request.post('/api/dev/reset');
  expect(response.ok()).toBe(true);
}

/**
 * Opens a page and waits until it is interactive: every chunk loaded (network idle) and the toaster (loaded after
 * the page) mounted, so the next click is handled and its toast shown. Under `next dev` chunks compile on demand.
 */
export async function gotoReady(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await expect(page.locator('section[aria-label^="Notifications"]')).toBeAttached({ timeout: 20_000 });
}

/** November figures for the team, straight from the API (Task 17). */
export async function novemberReport(page: Page) {
  const response = await page.request.get('/api/v1/reports?from=2026-11-01&to=2026-11-30');
  expect(response.ok()).toBe(true);
  const body: {
    totals: { available: number };
    people: { name: string; working: number }[];
  } = await response.json();
  return body;
}

/** The Timeline cell of a November day, found by its accessible name ("12 Nov: …"). */
export const dayCell = (page: Page, day: number) =>
  page.getByRole('list', { name: 'November 2026' }).getByRole('button', { name: new RegExp(`^${day} Nov:`) });
