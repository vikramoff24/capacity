/** Task 17 e2e: Settings and Import in mock mode (seeded November data, a connected simulated Azure DevOps). */
import { expect, type Page, test } from '@playwright/test';

import { makeTracker } from '../fixtures/make-tracker';
import { expectNoBlockingAxeViolations, gotoReady, novemberReport, resetMockData } from './e2e-helpers';

const MB = 1024 * 1024;
const adoCard = (page: Page) => page.getByRole('region', { name: 'Azure DevOps' });

async function setAdoScenario(page: Page, scenario: string) {
  const response = await page.request.post('/api/dev/azure-devops/scenario', { data: { scenario } });
  expect(response.status()).toBe(200);
}

test.beforeEach(async ({ page }) => {
  await resetMockData(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Settings (mock mode)', () => {
  test('untoggling Friday makes November 16 working days per person', async ({ page }) => {
    await gotoReady(page, '/settings');
    const friday = page.getByRole('button', { name: 'Fri' });
    await expect(friday).toHaveAttribute('aria-pressed', 'true');
    await friday.click();
    await expect(friday).toHaveAttribute('aria-pressed', 'false');
    await expect
      .poll(async () => (await novemberReport(page)).people.map((p) => p.working))
      .toEqual(Array.from({ length: 6 }, () => 16));
  });

  test('the connection card says mock mode and never shows the saved token', async ({ page }) => {
    await gotoReady(page, '/settings');
    const card = adoCard(page);
    await expect(card.getByText('Mock mode: Azure DevOps is simulated')).toBeVisible();
    await expect(card.getByText('Read-only in this version')).toBeVisible();
    await expect(card.getByText(/^•••• \S{1,4} · expires /)).toBeVisible();
    await expect(card.locator('input[type="password"]')).toHaveCount(0);
    await card.getByRole('button', { name: 'Replace token' }).first().click();
    await expect(card.getByLabel('Personal access token')).toHaveValue('');
  });

  test('with ado-unauthorized, Sync now stops the card; replacing the token reconnects it', async ({
    page,
  }) => {
    await gotoReady(page, '/settings');
    const card = adoCard(page);
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();
    await setAdoScenario(page, 'ado-unauthorized');
    await card.getByRole('button', { name: 'Sync now' }).click();
    await expect(card.getByText('Sync stopped', { exact: true })).toBeVisible();
    await expect(card.getByRole('alert')).toContainText('the token expired or was revoked');

    await setAdoScenario(page, 'ado-ok');
    await card.getByRole('button', { name: 'Replace token' }).first().click();
    const form = card.getByRole('form', { name: 'Replace token' });
    await form.getByLabel('Personal access token').fill('a-new-mock-token-1234');
    await form.getByLabel('Token expiry date').fill('2027-05-31');
    await form.getByRole('button', { name: 'Test connection' }).click();
    await expect(form.getByText(/^Connected as .+ · \d+ Tasks? found$/)).toBeVisible();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();
    await expect(card.getByText('•••• 1234 · expires 31 May 2027')).toBeVisible();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`passes axe in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await gotoReady(page, '/settings');
      await expect(adoCard(page)).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });

    test(`keeps the active Settings pill visible with inverse colours in ${scheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await gotoReady(page, '/settings');
      const settingsLink = page.getByRole('link', { name: 'Settings' });
      await expect(settingsLink).toBeVisible();
      await expect(settingsLink).toHaveAttribute('aria-current', 'page');
      if (scheme === 'dark') await expect(page.locator('html')).toHaveClass(/\bdark\b/);

      const styles = await settingsLink.evaluate((el) => {
        const computed = getComputedStyle(el);
        const body = getComputedStyle(document.body);
        return {
          backgroundColor: computed.backgroundColor,
          color: computed.color,
          bodyBackgroundColor: body.backgroundColor,
          bodyColor: body.color,
        };
      });
      expect(styles.backgroundColor).toBe(styles.bodyColor);
      expect(styles.color).toBe(styles.bodyBackgroundColor);
      expect(styles.backgroundColor).not.toBe(styles.color);

      await settingsLink.hover();
      const hoverStyles = await settingsLink.evaluate((el) => {
        const computed = getComputedStyle(el);
        return { backgroundColor: computed.backgroundColor, color: computed.color };
      });
      expect(hoverStyles.color).toBe(styles.bodyBackgroundColor);
      expect(hoverStyles.backgroundColor).not.toBe(hoverStyles.color);
    });
  }
});

test.describe('Import (mock mode)', () => {
  test('previews the tracker with its problems; after Confirm the people are on the team', async ({
    page,
  }) => {
    const workbook = await makeTracker({
      Resources: [
        { 'Developer Name': 'Zara', 'Role / Skill': 'Frontend', Team: 'Frontend', 'Active (Yes/No)': 'Yes' },
        { 'Developer Name': 'Yasir', 'Role / Skill': 'Frontend', Team: 'Frontend', 'Active (Yes/No)': 'Yes' },
      ],
      Leaves: [
        {
          Developer: 'Nobody Known',
          'Leave From': new Date('2026-11-23T00:00:00.000Z'),
          'Leave To': new Date('2026-11-24T00:00:00.000Z'),
          'Leave Type': 'Annual',
          'Approval Status': 'Approved',
        },
      ],
    });
    await gotoReady(page, '/settings/import');
    await page.getByLabel('File').setInputFiles({
      name: 'DeveloperCapacityLeaveTracker.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(workbook),
    });
    await page.getByRole('button', { name: 'Preview' }).click();
    const preview = page.getByRole('region', { name: 'Preview · DeveloperCapacityLeaveTracker.xlsx' });
    await expect(preview.getByText(/^\d+ problems?$/)).toBeVisible();
    await expect(preview.getByText('Skipped').first()).toBeVisible();
    await expectNoBlockingAxeViolations(page);
    await preview.getByRole('button', { name: 'Confirm import' }).click();
    await expect(page.getByRole('button', { name: 'Preview' })).toBeVisible();

    const people = await (await page.request.get('/api/v1/people')).json();
    expect(JSON.stringify(people)).toContain('"Zara"');
  });

  test('refuses a 6 MB file with “That file is larger than 5 MB.”', async ({ page }) => {
    await gotoReady(page, '/settings/import');
    await page.getByLabel('File').setInputFiles({
      name: 'huge.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.alloc(6 * MB),
    });
    await page.getByRole('button', { name: 'Preview' }).click();
    await expect(page.getByText('That file is larger than 5 MB.')).toBeVisible();
  });
});
