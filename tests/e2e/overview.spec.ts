/** Task 15 e2e: the Overview in mock mode (`pnpm e2e`: seeded November data, today 10 Nov). */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { waitForAnimationsToSettle } from './e2e-helpers';

const PHONE = { width: 390, height: 844 };
const BLOCKING_IMPACTS = new Set(['serious', 'critical']);
/** localStorage key the mock banner's scenario menu writes (Task 11). */
const SCENARIO_KEY = 'cp-mock-scenario';

const kpiValues = (page: Page) =>
  page
    .getByRole('list', { name: 'Key figures' })
    .getByRole('listitem')
    .filter({ visible: true })
    .locator('.tabular-nums')
    .allInnerTexts();

async function expectNoBlockingAxeViolations(page: Page) {
  await waitForAnimationsToSettle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const blocking = violations.filter((v) => v.impact && BLOCKING_IMPACTS.has(v.impact));
  expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test.describe('Overview (mock mode)', () => {
  test('shows the November KPIs 6, 3, 1, 6', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect.poll(() => kpiValues(page)).toEqual(['6', '3', '1', '6']);
  });

  test('lists 80021 first in Needs attention and 61% on Team load', async ({ page }) => {
    await page.goto('/');
    const attention = page.getByRole('region', { name: 'Needs attention' });
    await expect(attention.getByRole('listitem').first()).toContainText('80021');
    // The big counter itself (not just any 61% in the card) settles on 63 / 104 = 60.6% → 61%.
    const counter = page.getByRole('region', { name: 'Team load' }).locator('.tabular-nums').first();
    // Its text is the final value, once or twice (the counting copy next to the screen-reader copy).
    await expect(counter).toHaveText(/^(61%){1,2}$/);
  });

  test('theme toggle adds dark to <html> and survives a reload', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    // A click that lands before React hydrates the toggle does nothing (slow under `next dev`), so retry
    // the click until the theme really is dark.
    await expect(async () => {
      if (!(await html.evaluate((el) => el.classList.contains('dark')))) {
        await page.getByRole('button', { name: 'Toggle theme' }).click();
      }
      await expect(html).toHaveClass(/\bdark\b/, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
  });

  test('at 390 × 844 the bottom nav shows and the top nav does not', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');
    const navs = page.getByRole('navigation', { name: 'Main' });
    await expect(navs.filter({ hasText: 'More' })).toBeVisible();
    await expect(navs.filter({ hasText: 'Reports' })).toBeHidden();
  });

  test('with reduced motion the KPI shows its final value at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('list', { name: 'Key figures' })).toBeVisible();
    expect(await kpiValues(page)).toEqual(['6', '3', '1', '6']);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds no serious or critical violations in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Team load' })).toBeVisible();
      await expectNoBlockingAxeViolations(page);
    });
  }

  test('with scenario error it shows “Couldn’t load the overview.” and Retry', async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, 'error'), SCENARIO_KEY);
    await page.goto('/');
    // Next.js has its own (empty) alert, the route announcer: pick the error card by its text.
    await expect(page.getByRole('alert').filter({ hasText: /Couldn.t load the overview\./ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('navigates Overview weeks with ‹ › and keeps ?week= across reload (QA-15)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('region', { name: '9–15 Nov' })).toBeVisible();

    // Retry clicking until React has hydrated and updated `?week=` via history.pushState.
    await expect(async () => {
      if (!new URL(page.url()).searchParams.has('week')) {
        await page.getByRole('button', { name: '16 Nov (next week)' }).click();
      }
      await expect(page).toHaveURL(/\?week=2026-11-16/, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole('region', { name: '16–22 Nov', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Capacity · 16–22 Nov' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('region', { name: '16–22 Nov', exact: true })).toBeVisible();

    await expect(async () => {
      if (new URL(page.url()).searchParams.has('week')) {
        await page.getByRole('button', { name: '9 Nov (previous week)' }).click();
      }
      await expect(page).toHaveURL(/\/$/, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole('region', { name: '9–15 Nov' })).toBeVisible();
  });
});
