/** Task 17 e2e: the Leave screen in mock mode (seeded November data, today 10 Nov). */
import { expect, test } from '@playwright/test';

import { expectNoBlockingAxeViolations, gotoHydrated, novemberReport, resetMockData } from './e2e-helpers';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await resetMockData(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Leave (mock mode)', () => {
  test('shows November: 16 leave days, who is away and the register', async ({ page }) => {
    await gotoHydrated(page, '/leave');
    await expect(page.getByText('November 2026 · 16 leave days across the team · 2 holidays')).toBeVisible();
    const strip = page.getByRole('table', { name: 'Leave by person and day' });
    await expect(
      strip.getByRole('row', { name: /^Shrey/ }).getByTitle('10 Nov · Annual (approved)'),
    ).toBeAttached();
    await expect(page.getByRole('region', { name: 'Leave register' }).getByRole('listitem')).toHaveCount(5);
  });

  test('approved leave for Yasir on 23–24 Nov lowers November available days by 2 on Reports', async ({
    page,
  }) => {
    const before = (await novemberReport(page)).totals.available;
    await gotoHydrated(page, '/leave');
    const form = page.getByRole('form', { name: 'Add leave' });
    await form.getByLabel('Person').selectOption({ label: 'Yasir' });
    await form.getByLabel('From').fill('2026-11-23');
    await form.getByLabel('To').fill('2026-11-24');
    await expect(form.getByText(/^Yasir · 2 working days\. Affects:/)).toBeVisible();
    await form.getByRole('button', { name: 'Save leave' }).click();
    await expect(page.getByText('Leave saved · capacity and at-risk tasks updated')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Leave register' }).getByRole('listitem')).toHaveCount(6);

    await expect.poll(async () => (await novemberReport(page)).totals.available).toBe(before - 2);
    await gotoHydrated(page, '/reports');
    await expect(page.getByRole('list', { name: 'Report figures' })).toContainText(
      `of ${before - 2} available days`,
    );
  });

  test('keeps the month in the URL', async ({ page }) => {
    await gotoHydrated(page, '/leave?month=2026-11');
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page).toHaveURL(/month=2026-12/);
    await expect(page.getByText(/^December 2026 ·/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^December 2026 ·/)).toBeVisible();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`passes axe in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await gotoHydrated(page, '/leave');
      await expect(page.getByRole('table', { name: 'Leave by person and day' })).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
