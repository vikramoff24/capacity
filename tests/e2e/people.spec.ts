/**
 * Task 16 e2e: People in mock mode (seeded November data, today 10 Nov).
 * Component tests: tests/components/people-screen.test.tsx.
 */
import { expect, type Page, test } from '@playwright/test';

import { expectNoBlockingAxeViolations, gotoReady, resetMockData } from './e2e-helpers';

/** Who is on leave on 10 Nov (sorted; the table keeps the database's order). */
const ON_LEAVE = ['Sanskar', 'Shrey', 'Vishok'];

/** Names in the desktop table. */
const tableNames = (page: Page) =>
  page
    .getByRole('table', { name: 'Team members' })
    .getByRole('link')
    .locator('span:last-child')
    .allInnerTexts();

test.describe('People (mock mode)', () => {
  test.beforeEach(async ({ page }) => {
    await resetMockData(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('filter “On leave” shows exactly Shrey, Vishok and Sanskar, and survives a reload', async ({
    page,
  }) => {
    await gotoReady(page, '/people');
    await page.getByRole('button', { name: /^On leave/ }).click();
    await expect(page).toHaveURL(/filter=on-leave/);
    await expect.poll(async () => (await tableNames(page)).sort()).toEqual(ON_LEAVE);
    await page.reload();
    await expect.poll(async () => (await tableNames(page)).sort()).toEqual(ON_LEAVE);
  });

  test('adds and edits a person with required Azure DevOps email', async ({ page }) => {
    await gotoReady(page, '/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add person' });
    await dialog.getByLabel('Name').fill('Meera');
    await dialog.getByLabel('Azure DevOps email').fill('meera@example.com');
    await dialog.getByRole('button', { name: 'Add person' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => tableNames(page)).toContain('Meera');

    await page
      .getByRole('table', { name: 'Team members' })
      .getByRole('button', { name: 'Edit Meera' })
      .click();
    const editDialog = page.getByRole('dialog', { name: 'Edit person' });
    await editDialog.getByLabel('Azure DevOps email').fill('meera.r@example.com');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await expect(
      page.getByRole('table', { name: 'Team members' }).getByText('meera.r@example.com'),
    ).toBeVisible();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds no serious or critical violations in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await gotoReady(page, '/people');
      await expect(page.getByRole('table', { name: 'Team members' })).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }
});
