/**
 * Task 16 e2e: People in mock mode (seeded November data, today 10 Nov).
 * TODO: enable once Task 11 mock mode is merged; until then tests/components/people-screen.test.tsx covers it.
 */
import { expect, type Page, test } from '@playwright/test';

import { expectNoBlockingAxeViolations, resetMockData } from './e2e-helpers';

/** Names in the desktop table, in order. */
const tableNames = (page: Page) =>
  page
    .getByRole('table', { name: 'Team members' })
    .getByRole('link')
    .locator('span:last-child')
    .allInnerTexts();

// enable once Task 11 is merged
test.describe.fixme('People (mock mode)', () => {
  test.beforeEach(async ({ page }) => {
    await resetMockData(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('filter “On leave” shows exactly Shrey, Vishok and Sanskar, and survives a reload', async ({
    page,
  }) => {
    await page.goto('/people');
    await page.getByRole('button', { name: /^On leave/ }).click();
    await expect(page).toHaveURL(/filter=on-leave/);
    await expect.poll(() => tableNames(page)).toEqual(['Shrey', 'Vishok', 'Sanskar']);
    await page.reload();
    await expect.poll(() => tableNames(page)).toEqual(['Shrey', 'Vishok', 'Sanskar']);
  });

  test('adds a person', async ({ page }) => {
    await page.goto('/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add person' });
    await dialog.getByLabel('Name').fill('Meera');
    await dialog.getByRole('button', { name: 'Add person' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => tableNames(page)).toContain('Meera');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds no serious or critical violations in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/people');
      await expect(page.getByRole('table', { name: 'Team members' })).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
