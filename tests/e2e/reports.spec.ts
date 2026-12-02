/** Task 17 e2e: the Reports screen in mock mode (seeded November data, today 10 Nov). */
import { expect, type Page, test } from '@playwright/test';

import { expectNoBlockingAxeViolations, gotoHydrated, resetMockData } from './e2e-helpers';

const utilisationTile = (page: Page) =>
  page.getByRole('list', { name: 'Report figures' }).getByRole('listitem').filter({ hasText: 'Utilisation' });

test.beforeEach(async ({ page }) => {
  await resetMockData(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Reports (mock mode)', () => {
  test('This month shows 61% and This week shows 94%', async ({ page }) => {
    await gotoHydrated(page, '/reports');
    await expect(utilisationTile(page)).toContainText('61%');
    await page.getByRole('radio', { name: 'This week' }).click();
    await expect(utilisationTile(page)).toContainText('94%');
    await expect(page).toHaveURL(/period=week/);
    await page.reload();
    await expect(utilisationTile(page)).toContainText('94%');
  });

  test('writes the manager summary and exports Excel and CSV', async ({ page }) => {
    await gotoHydrated(page, '/reports');
    await expect(page.getByRole('region', { name: 'Summary for your manager' })).toContainText(
      'Aditiya overbooked on 12–13 Nov',
    );
    const href = await page.getByRole('link', { name: 'Download the report as Excel' }).getAttribute('href');
    const xlsx = await page.request.get(href ?? '');
    expect(xlsx.status()).toBe(200);
    expect(xlsx.headers()['content-disposition']).toContain('capacity-report-2026-11-01-to-2026-11-30.xlsx');
    const csvHref = await page.getByRole('link', { name: 'Download the report as CSV' }).getAttribute('href');
    const csv = await (await page.request.get(csvHref ?? '')).text();
    expect(csv.split(/\r?\n/)[0]).toBe('Person,Working,Leave,Available,Assigned,Free,Over days,Utilisation');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`passes axe in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await gotoHydrated(page, '/reports');
      await expect(utilisationTile(page)).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
