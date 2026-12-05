/**
 * Task 11: the app runs in mock mode (`pnpm dev:mock`, started by Playwright) with no database, Clerk, Azure
 * DevOps or secrets: in-memory seeded November data, a mock user and MSW scenarios behind the "Mock data" pill.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { waitForAnimationsToSettle } from './e2e-helpers';

test.describe.configure({ mode: 'serial' });

const SERIOUS = new Set(['serious', 'critical']);

async function seriousViolations(page: Page) {
  await waitForAnimationsToSettle(page);
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.filter((v) => SERIOUS.has(v.impact ?? '')).map((v) => v.id);
}

interface WorkItemRow {
  externalId: string | null;
  start: string | null;
  end: string | null;
}

async function datesOf98324(page: Page) {
  const response = await page.request.get('/api/v1/work-items?tab=scheduled');
  expect(response.ok()).toBe(true);
  const body: { items: WorkItemRow[] } = await response.json();
  const item = body.items.find((i) => i.externalId === '98324');
  return { start: item?.start, end: item?.end };
}

/** The pill appears once the MSW worker runs, so requests after it see the chosen scenario. */
const mockPill = (page: Page) => page.getByRole('button', { name: /mock data/i });

/** Fetches through the page, so the MSW service worker (and the chosen scenario) answers. */
const fetchInPage = (page: Page, path: string) =>
  page.evaluate(async (url) => {
    const response = await fetch(url);
    return { status: response.status, body: await response.json() };
  }, path);

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/dev/reset');
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.localStorage.removeItem('cp-mock-scenario'));
  await expect(mockPill(page)).toBeVisible();
});

test('starts without secrets and shows the "Mock data" pill', async ({ page }) => {
  await expect(mockPill(page)).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test('serves the seeded November team from the in-memory database', async ({ page }) => {
  const response = await page.request.get('/api/v1/overview');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.today).toBe('2026-11-10');
  expect(body.kpis.teamSize).toBe(6);
});

/** Matches `MOCK_CRON_SECRET` in src/mocks/mode.ts (mock mode's cron secret when CRON_SECRET is unset). */
const MOCK_CRON_SECRET = 'mock-cron-secret-not-a-secret';

test('a nudged work item keeps its new dates until /api/dev/reset', async ({ page }) => {
  expect(await datesOf98324(page)).toEqual({ start: '2026-11-12', end: '2026-11-13' });

  // 98324 is owned by Azure DevOps (read-only in the app): change it there, then let the sync bring it in.
  const nudge = await page.request.post('/api/dev/azure-devops/tasks/98324', {
    data: { start: '2026-11-16', end: '2026-11-17' },
  });
  expect(nudge.status()).toBe(200);
  const sync = await page.request.post('/api/cron/azure-devops-sync', {
    headers: { authorization: `Bearer ${MOCK_CRON_SECRET}` },
  });
  expect(sync.status()).toBe(200);
  await page.reload();
  expect(await datesOf98324(page)).toEqual({ start: '2026-11-16', end: '2026-11-17' });

  expect((await page.request.post('/api/dev/reset')).status()).toBe(200);
  expect(await datesOf98324(page)).toEqual({ start: '2026-11-12', end: '2026-11-13' });
});

test('the banner switches the MSW scenario to error', async ({ page }) => {
  expect((await fetchInPage(page, '/api/v1/overview')).status).toBe(200);

  await mockPill(page).click();
  await page.getByRole('menuitemradio', { name: 'Error' }).click();
  await expect(page.getByRole('button', { name: /mock data.*error/i })).toBeVisible();

  const failed = await fetchInPage(page, '/api/v1/overview');
  expect(failed.status).toBe(500);
  expect(failed.body.error.code).toBe('UNEXPECTED');
  expect(await seriousViolations(page)).toEqual([]);

  // The choice survives a reload (localStorage), and Default hands requests back to the in-memory server.
  await page.reload();
  await expect(mockPill(page)).toBeVisible();
  expect((await fetchInPage(page, '/api/v1/overview')).status).toBe(500);
  await mockPill(page).click();
  await page.getByRole('menuitemradio', { name: 'Default' }).click();
  expect((await fetchInPage(page, '/api/v1/overview')).status).toBe(200);
});

test('Overview shows the KPIs 6, 3, 1, 6 next to the pill', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const kpis = page
    .getByRole('list', { name: 'Key figures' })
    .getByRole('listitem')
    .filter({ visible: true });
  await expect.poll(() => kpis.locator('.tabular-nums').allInnerTexts()).toEqual(['6', '3', '1', '6']);
  await expect(mockPill(page)).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test('scenario error from the banner shows the overview error with Retry', async ({ page }) => {
  await mockPill(page).click();
  await page.getByRole('menuitemradio', { name: 'Error' }).click();
  // Next.js has its own (empty) alert, the route announcer: pick the error card by its text.
  await expect(page.getByRole('alert').filter({ hasText: /Couldn.t load the overview\./ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
});

// QA-05: a scenario saved in localStorage holds on reload, also where the page streams in or re-renders.
for (const path of ['/timeline', '/work']) {
  test(`a saved error scenario holds on reload of ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.localStorage.setItem('cp-mock-scenario', 'error'));
    for (let i = 0; i < 2; i += 1) {
      await page.reload({ waitUntil: 'networkidle' });
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: /Couldn.t load/ })
          .first(),
      ).toBeVisible();
    }
  });
}
