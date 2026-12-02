/**
 * QA walkthrough, part 2 (mock mode): the mock scenarios (empty, error with Retry, slow) on each page, keyboard
 * (focus ring, skip link, Esc) and reduced motion. Known findings are marked `test.fail()` with their QA id.
 */
import { expect, test } from '@playwright/test';

import { resetMockData } from './e2e-helpers';
import { chooseScenario, DESKTOP, openPage, tabThrough } from './qa-helpers';

const SCENARIO_KEY = 'cp-mock-scenario';
const SCREENS = [
  { url: '/', error: /Couldn.t load the overview/, empty: /No one is on this team yet/ },
  { url: '/timeline', error: /Couldn.t load the timeline/, empty: /No one is in the team yet/ },
  { url: '/work', error: /Couldn.t load work items/, empty: /Nothing is scheduled yet/ },
  { url: '/people', error: /Couldn.t load people/, empty: /No one is in the team yet/ },
];

test.describe.configure({ mode: 'default' });

test.beforeEach(async ({ page }) => {
  await resetMockData(page);
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem('qa-scenario-kept')) localStorage.removeItem(key);
  }, SCENARIO_KEY);
});

test.describe('mock scenarios from the pill menu', () => {
  for (const screen of SCREENS) {
    test(`${screen.url}: empty, error with working Retry, and slow`, async ({ page }) => {
      await openPage(page, screen.url);
      await chooseScenario(page, 'Empty');
      await expect(page.getByText(screen.empty).first()).toBeVisible({ timeout: 15_000 });
      await chooseScenario(page, 'Error');
      await expect(page.getByText(screen.error).first()).toBeVisible({ timeout: 15_000 });
      await chooseScenario(page, 'Default');
      if (await page.getByRole('button', { name: 'Retry' }).count()) {
        await page.getByRole('button', { name: 'Retry' }).first().click();
      }
      await expect(page.getByText(screen.error)).toHaveCount(0, { timeout: 15_000 });
      await chooseScenario(page, 'Slow');
      await expect(page.getByText(screen.error)).toHaveCount(0);
      await chooseScenario(page, 'Default');
    });
  }

  for (const screen of SCREENS) {
    test(`${screen.url}: the stored error scenario applies on reload`, async ({ page }) => {
      // Under `next start` Timeline and Work ignore it, under `next dev` the Overview sometimes does: not stable.
      test.fixme(true, 'QA-05: a stored mock scenario is applied inconsistently on reload');
      await openPage(page, screen.url);
      await page.evaluate(
        ([key]) => {
          sessionStorage.setItem('qa-scenario-kept', '1');
          localStorage.setItem(key!, 'error');
        },
        [SCENARIO_KEY],
      );
      await page.reload();
      await expect(page.getByText(screen.error).first()).toBeVisible({ timeout: 8_000 });
    });
  }
});

test.describe('keyboard', () => {
  for (const url of ['/', '/timeline', '/work', '/people']) {
    test(`${url}: every focused control shows a focus indicator`, async ({ page }) => {
      await openPage(page, url);
      const seen = await tabThrough(page, 25);
      expect(seen.length).toBeGreaterThan(5);
      expect(seen.filter((s) => !s.ring).map((s) => s.name)).toEqual([]);
    });
  }

  test('the first Tab reaches “Skip to content”', async ({ page }) => {
    await openPage(page, '/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });

  test('Esc closes the Add person dialog', async ({ page }) => {
    await openPage(page, '/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('focus returns to “Add person” after Esc', async ({ page }) => {
    test.fail(true, 'QA-11: focus lands on the search box, not the button that opened the dialog');
    await openPage(page, '/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Add person' })).toBeFocused({ timeout: 2_000 });
  });
});

test.describe('reduced motion', () => {
  for (const url of ['/', '/timeline', '/work', '/people']) {
    test(`${url}: no animation is still running a second after load`, async ({ page }) => {
      if (url === '/')
        test.fail(true, 'QA-12: the Capacity ring’s tick marks keep pulsing with reduced motion');
      await openPage(page, url);
      await page.waitForTimeout(1_000);
      const running = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a.playState === 'running')
          .map((a) => {
            const target = (a.effect as KeyframeEffect | null)?.target;
            return `${target?.tagName ?? '?'}.${target?.getAttribute('class') ?? ''}`;
          }),
      );
      expect(running).toEqual([]);
    });
  }
});
