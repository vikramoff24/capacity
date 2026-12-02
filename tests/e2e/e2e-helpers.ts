/** Shared e2e helpers for the Task 17 screens (mock mode: seeded November data, today 10 Nov). */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

/** No serious or critical axe violations on the page as it is now. */
export async function expectNoBlockingAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
  expect(
    blocking.map(
      (v) => `${v.id}: ${v.help} (${v.nodes[0]?.target.join(' ')}: ${v.nodes[0]?.failureSummary})`,
    ),
  ).toEqual([]);
}

/**
 * Opens `path` and waits until the page is interactive: the "Mock data" pill only renders once the client
 * runs (Task 11) and the network then goes idle, so a click never lands on server HTML before hydration.
 */
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('button', { name: /mock data/i })).toBeVisible({ timeout: 20_000 });
  // Lazily loaded cards and forms hydrate once their chunks arrive.
  await page.waitForLoadState('networkidle');
}

/** Back to the seeded data and the `ado-ok` Azure DevOps (Task 11's `/api/dev/reset`). */
export async function resetMockData(page: Page) {
  expect((await page.request.post('/api/dev/reset')).status()).toBe(200);
}

/** November figures for the team, straight from the API. */
export async function novemberReport(page: Page) {
  const response = await page.request.get('/api/v1/reports?from=2026-11-01&to=2026-11-30');
  expect(response.ok()).toBe(true);
  const body: {
    totals: { available: number };
    people: { name: string; working: number }[];
  } = await response.json();
  return body;
}
