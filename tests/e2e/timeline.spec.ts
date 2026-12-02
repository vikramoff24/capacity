/**
 * Task 16 e2e: the Timeline in mock mode (seeded November data, today 10 Nov).
 * Component tests: tests/components/timeline-screen.test.tsx.
 */
import { expect, test } from '@playwright/test';

import { dayCell, expectNoBlockingAxeViolations, gotoReady, resetMockData } from './e2e-helpers';

const ADITIYA_NOVEMBER = '/timeline?person=aditiya&month=2026-11';

test.describe('Timeline (mock mode)', () => {
  test.beforeEach(async ({ page }) => {
    await resetMockData(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('Aditiya is at 200% on 12 and 13 Nov and 9 Nov is a holiday', async ({ page }) => {
    await page.goto(ADITIYA_NOVEMBER);
    await expect(dayCell(page, 12)).toContainText('200%');
    await expect(dayCell(page, 13)).toContainText('200%');
    await expect(dayCell(page, 9)).toContainText('Holiday');
    await expect(dayCell(page, 9)).toHaveAttribute('title', /Deepavali/);
    const month = page.getByRole('region', { name: 'November 2026' });
    await expect(month).toContainText(/(^|\D)11 days \/ 20 available/);
    await expect(page.getByRole('complementary', { name: 'Aditiya' })).toContainText('Free days11 days');
  });

  test('reloading /timeline?person=aditiya&month=2026-11 reopens Aditiya’s November', async ({ page }) => {
    await gotoReady(page, '/timeline');
    await page.getByRole('button', { name: /Shrey/ }).first().click();
    await expect(page).toHaveURL(/person=shrey/);
    await page.goto(ADITIYA_NOVEMBER);
    await page.reload();
    await expect(page.getByRole('button', { name: /Aditiya/, pressed: true })).toBeVisible();
    await expect(page.getByRole('list', { name: 'November 2026' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Aditiya' })).toBeVisible();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds no serious or critical violations in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto(ADITIYA_NOVEMBER);
      await expect(dayCell(page, 12)).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
