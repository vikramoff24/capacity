/**
 * Task 16 e2e: Work items in mock mode (seeded November data, today 10 Nov, simulated Azure DevOps).
 * Component tests: tests/components/work-items-screen.test.tsx.
 */
import { expect, type Page, test } from '@playwright/test';

import { dayCell, expectNoBlockingAxeViolations, gotoReady, resetMockData } from './e2e-helpers';

/** Sync now's first click loads (and under next dev compiles) the settings feature. */
const SYNC_TIMEOUT_MS = 20_000;

const details = (page: Page) => page.getByRole('complementary', { name: 'Task details' });

/** Opens the manual "Referral" item (it has no Azure DevOps id, so its `?item=` is the app's id). */
const openReferral = (page: Page) =>
  page
    .getByRole('table', { name: 'Work items' })
    .getByRole('button', { name: /Referral/ })
    .click();

const overviewKpi = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Key figures' })
    .getByRole('listitem')
    .filter({ hasText: name })
    .locator('.tabular-nums');

test.describe('Work items (mock mode)', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    await resetMockData(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('the Azure DevOps item 98324 has no date nudge and links to Azure DevOps', async ({ page }) => {
    await gotoReady(page, '/work?item=98324');
    await expect(details(page)).toContainText('Azure DevOps · Task 98324');
    await expect(details(page).getByRole('button', { name: /working day/ })).toHaveCount(0);
    await expect(details(page).getByRole('link', { name: 'Open in Azure DevOps' })).toBeVisible();
    await page.getByRole('button', { name: 'Sync now' }).click();
    await expect(page.getByText('Synced with Azure DevOps')).toBeVisible({ timeout: SYNC_TIMEOUT_MS });
    await expect(details(page)).toContainText('Dates come from Azure DevOps · synced just now');
    await expect(page.getByText('Azure DevOps Tasks · synced just now · checks every 5 min')).toBeVisible();
  });

  test('moving 98324 to 16–17 Nov in Azure DevOps and Sync now clears Aditiya’s overload', async ({
    page,
  }) => {
    const moved = await page.request.post('/api/dev/azure-devops/tasks/98324', {
      data: { start: '2026-11-16', end: '2026-11-17' },
    });
    expect(moved.ok()).toBe(true);
    await gotoReady(page, '/work');
    await page.getByRole('button', { name: 'Sync now' }).click();
    await expect(page.getByText('Synced with Azure DevOps')).toBeVisible({ timeout: SYNC_TIMEOUT_MS });
    await page.goto('/timeline?person=aditiya&month=2026-11');
    await expect(dayCell(page, 12)).not.toContainText('200%');
    await expect(dayCell(page, 12)).toHaveAccessibleName(/^12 Nov: 100% booked$/);
    await page.goto('/');
    await expect(overviewKpi(page, 'Overloaded')).toHaveText('0');
  });

  test('a manual item can be nudged › and keeps its new dates after reload', async ({ page }) => {
    // The only manual item in the seed (Referral) is in the backlog: give it dates first.
    await gotoReady(page, '/work?tab=backlog');
    await openReferral(page);
    const panel = details(page);
    await expect(panel).toContainText('Manual item');
    await panel.getByLabel('Start').fill('2026-11-16');
    await panel.getByLabel('End').fill('2026-11-17');
    await panel.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    await gotoReady(page, '/work');
    await openReferral(page);
    await expect(page).toHaveURL(/item=/);
    await expect(details(page).getByRole('status')).toHaveText('16–17 Nov');
    await details(page).getByRole('button', { name: 'Move one working day later' }).click();
    await expect(details(page).getByRole('status')).toHaveText('17–18 Nov');
    await page.reload();
    await expect(details(page).getByRole('status')).toHaveText('17–18 Nov');
  });

  test('filters scheduled tasks by Start date and End date in URL', async ({ page }) => {
    await gotoReady(page, '/work');
    await page.getByLabel('Start date', { exact: true }).fill('2026-11-16');
    await page.getByLabel('End date', { exact: true }).fill('2026-11-20');
    await expect(page).toHaveURL(/from=2026-11-16/);
    await expect(page).toHaveURL(/to=2026-11-20/);
    const rows = page.getByRole('table', { name: 'Work items' }).getByRole('row');
    await expect(rows).toHaveCount(6);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('section[aria-label^="Notifications"]')).toBeAttached({ timeout: 20_000 });
    await expect(page.getByLabel('Start date', { exact: true })).toHaveValue('2026-11-16');
    await expect(rows).toHaveCount(6);
    await page.getByRole('button', { name: 'Clear dates' }).click();
    await expect(rows).toHaveCount(12);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds no serious or critical violations in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/work?item=98324');
      await expect(details(page)).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
