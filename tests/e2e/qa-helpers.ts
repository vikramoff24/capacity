/** Shared steps for the QA walkthrough specs (qa-walkthrough*.spec.ts). */
import { expect, type Page } from '@playwright/test';

export const DESKTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };

/**
 * Opens a page and waits until its data is drawn and the toaster is mounted. Not `networkidle` (as
 * e2e-helpers' gotoReady): the app polls the sync status, so against `next start` the network never goes quiet.
 */
export async function openPage(page: Page, url: string) {
  await page.goto(url);
  // Under `next dev` chunks compile on demand: give the network a moment to settle so the first click lands.
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
  await expect(page.locator('section[aria-label^="Notifications"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0, { timeout: 20_000 });
  // The pill appears once the client has hydrated and the mock worker runs: clicks are handled from then on.
  await expect(page.getByRole('button', { name: /^Mock data/ })).toBeVisible({ timeout: 30_000 });
}

/** Picks a scenario from the "Mock data" pill's menu (every query is fetched again under it). */
export async function chooseScenario(page: Page, name: 'Default' | 'Empty' | 'Error' | 'Slow') {
  await page.getByRole('button', { name: /^Mock data/ }).click();
  await page.getByRole('menuitemradio', { name }).click();
}

export const details = (page: Page) => page.getByRole('complementary', { name: 'Task details' });

export const peopleNames = (page: Page) =>
  page
    .getByRole('table', { name: 'Team members' })
    .getByRole('link')
    .locator('span:last-child')
    .allInnerTexts();

export const kpi = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Key figures' })
    .getByRole('listitem')
    .filter({ hasText: name })
    .locator('.tabular-nums');

/**
 * Tabs `steps` times and returns, for each focused control, its name and whether focusing it changed how it
 * (or its wrapper, for inputs styled with focus-within) looks: an outline, ring or border.
 */
export async function tabThrough(page: Page, steps: number) {
  const seen: { name: string; ring: boolean }[] = [];
  for (let i = 0; i < steps; i += 1) {
    await page.keyboard.press('Tab');
    // Waits out the controls' colour/shadow transitions before each reading.
    const info = await page.evaluate(`(async () => {
      const settle = () => new Promise((resolve) => setTimeout(resolve, 250));
      const el = document.activeElement;
      if (!el || el === document.body || el.closest('nextjs-portal') || el.tagName === 'NEXTJS-PORTAL') return null;
      const look = (n) => { const s = getComputedStyle(n); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor].join('|'); };
      await settle();
      const focusedLook = look(el) + look(el.parentElement);
      el.blur();
      await settle();
      const plainLook = look(el) + look(el.parentElement);
      el.focus({ focusVisible: true });
      return { name: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40), ring: focusedLook !== plainLook };
    })()`);
    if (info) seen.push(info as { name: string; ring: boolean });
  }
  return seen;
}
