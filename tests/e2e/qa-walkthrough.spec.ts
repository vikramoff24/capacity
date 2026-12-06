/**
 * QA functional walkthrough (mock mode, seeded November data, today 10 Nov): navigation, URL state, People
 * search/filters/add, the Work item panel and Sync now, Overview interactions. States, keyboard and reduced
 * motion are in qa-walkthrough-states.spec.ts. Known findings are marked `test.fail()` with their QA id
 * (qa-artifacts/findings.md); remove the mark when the fix lands.
 */
import { expect, test } from '@playwright/test';

import { dayCell, resetMockData } from './e2e-helpers';
import { DESKTOP, details, kpi, openPage, peopleNames, PHONE } from './qa-helpers';

const SYNC_TIMEOUT_MS = 20_000;
/** Under `next dev` (pnpm e2e) a page or action compiles on first use. */
const NAV_TIMEOUT_MS = 20_000;

// Independent tests (each resets the data), run in order in one worker.
test.describe.configure({ mode: 'default' });

test.beforeEach(async ({ page }) => {
  await resetMockData(page);
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('navigation', () => {
  const PAGES: Array<{ link: string; url: RegExp; heading: string | RegExp; phoneHeading?: string }> = [
    { link: 'Overview', url: /\/$/, heading: /Good (morning|afternoon|evening)|Hello/ },
    { link: 'Timeline', url: /\/timeline/, heading: 'Timeline' },
    // QA-18: the Work page heading shortens to "Work" at phone widths.
    { link: 'Work', url: /\/work/, heading: 'Work items', phoneHeading: 'Work' },
    { link: 'People', url: /\/people/, heading: 'People' },
  ];

  test('every top nav link reaches its page and marks it current', async ({ page }) => {
    await openPage(page, '/people');
    const nav = page.getByRole('navigation', { name: 'Main' }).filter({ hasText: 'Reports' });
    for (const target of PAGES) {
      await nav.getByRole('link', { name: target.link, exact: true }).click();
      await expect(page).toHaveURL(target.url, { timeout: NAV_TIMEOUT_MS });
      await expect(page.getByRole('heading', { level: 1, name: target.heading })).toBeVisible();
      await expect(nav.getByRole('link', { name: target.link, exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
  });

  for (const name of ['Leave', 'Reports', 'Settings']) {
    test(`the ${name} link reaches a page, not a 404`, async ({ page }) => {
      await openPage(page, '/');
      await page.getByRole('link', { name, exact: true }).first().click();
      await expect(page).toHaveURL(new RegExp(`/${name.toLowerCase()}$`));
      await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0, { timeout: 3_000 });
    });
  }

  test('every bottom nav link reaches its page at 390', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, '/');
    const nav = page.getByRole('navigation', { name: 'Main' }).filter({ hasText: 'More' });
    for (const target of PAGES.filter((p) => p.link !== 'People')) {
      await nav.getByRole('link', { name: target.link, exact: true }).click();
      await expect(page).toHaveURL(target.url, { timeout: NAV_TIMEOUT_MS });
      await expect(
        page.getByRole('heading', { level: 1, name: target.phoneHeading ?? target.heading }),
      ).toBeVisible();
    }
  });
});

test.describe('URL state survives reload', () => {
  test('Timeline person and month', async ({ page }) => {
    await openPage(page, '/timeline');
    await page.getByRole('button', { name: /Sanskar/ }).click();
    await expect(page).toHaveURL(/person=sanskar/);
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page).toHaveURL(/month=2026-12/);
    await page.reload();
    await expect(page.getByRole('button', { name: /Sanskar/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('December 2026')).toBeVisible();
  });

  test('People filter and search', async ({ page }) => {
    await openPage(page, '/people');
    await page.getByRole('button', { name: /^On leave/ }).click();
    await page.getByRole('searchbox', { name: 'Search people' }).fill('vis');
    await expect(page).toHaveURL(/filter=on-leave/);
    await expect(page).toHaveURL(/q=vis/);
    await page.reload();
    await expect(page.getByRole('searchbox', { name: 'Search people' })).toHaveValue('vis');
    await expect.poll(() => peopleNames(page)).toEqual(['Vishok']);
  });

  test('Work health and item', async ({ page }) => {
    await openPage(page, '/work');
    await page.getByRole('button', { name: /^Overdue/ }).click();
    await expect(page).toHaveURL(/health=overdue/);
    await page
      .getByRole('table', { name: 'Work items' })
      .getByRole('button', { name: /Override of denial/ })
      .click();
    await expect(page).toHaveURL(/item=65988/);
    await page.reload();
    await expect(page).toHaveURL(/health=overdue/);
    await expect(details(page)).toContainText('65988');
  });
});

test.describe('People', () => {
  test('search by name and by skill, and a no-match message', async ({ page }) => {
    await openPage(page, '/people');
    const search = page.getByRole('searchbox', { name: 'Search people' });
    await search.fill('react');
    await expect.poll(async () => (await peopleNames(page)).length).toBe(6);
    await search.fill('yas');
    await expect.poll(() => peopleNames(page)).toEqual(['Yasir']);
    await search.fill('zzz');
    await expect(page.getByText('No one matches. Try another name or skill.')).toBeVisible();
  });

  test('each filter chip count matches the rows it shows', async ({ page }) => {
    await openPage(page, '/people');
    const chips = page.getByRole('group', { name: 'Filter people' }).getByRole('button');
    for (const label of await chips.allInnerTexts()) {
      const count = Number(/(\d+)\s*$/.exec(label)?.[1]);
      await chips
        .filter({ hasText: label.replace(/\s*\d+\s*$/, '') })
        .first()
        .click();
      if (count > 0) await expect.poll(async () => (await peopleNames(page)).length, label).toBe(count);
    }
  });

  test('Add person rejects an empty name, missing DevOps email, and 500% capacity, and saves nothing', async ({
    page,
  }) => {
    await openPage(page, '/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add person' });
    await dialog.getByRole('button', { name: 'Add person' }).click();
    await expect(dialog.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByLabel('Azure DevOps email')).toHaveAttribute('aria-invalid', 'true');
    await dialog.getByLabel('Name').fill('Meera');
    await dialog.getByLabel('Azure DevOps email').fill('meera@example.com');
    await dialog.getByLabel('Capacity %').fill('500');
    await dialog.getByRole('button', { name: 'Add person' }).click();
    await expect(dialog.getByLabel('Capacity %')).toHaveAttribute('aria-invalid', 'true');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const people = await (await page.request.get('/api/v1/people')).text();
    expect(people).not.toContain('Meera');
  });

  test('Add person with valid input adds a row and a toast', async ({ page }) => {
    await openPage(page, '/people');
    await page.getByRole('button', { name: 'Add person' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add person' });
    await dialog.getByLabel('Name').fill('Meera');
    await dialog.getByLabel('Azure DevOps email').fill('meera@example.com');
    await dialog.getByLabel('Skills (optional, comma-separated)').fill('Java');
    await dialog.getByRole('button', { name: 'Add person' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/New person added/)).toBeVisible();
    await expect.poll(() => peopleNames(page)).toContain('Meera');
  });
});

test.describe('Work item panel', () => {
  test('Azure DevOps item: read-only dates, link target, estimate and notes save', async ({ page }) => {
    await openPage(page, '/work?item=98324');
    const panel = details(page);
    await expect(panel.getByRole('button', { name: /working day/ })).toHaveCount(0);
    await expect(panel.getByLabel('Start')).toHaveCount(0);
    const link = panel.getByRole('link', { name: 'Open in Azure DevOps' });
    await expect(link).toHaveAttribute('href', /dev\.azure\.com\/.+\/98324$/);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await panel.getByLabel('Estimate (days)').fill('3');
    await panel.getByLabel('Notes').fill('QA note');
    await panel.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible({ timeout: NAV_TIMEOUT_MS });
    await expect(panel.getByRole('button', { name: 'Save details' })).toBeEnabled();
    await page.reload();
    await expect(details(page).getByLabel('Estimate (days)')).toHaveValue('3', { timeout: 10_000 });
    await expect(details(page).getByLabel('Notes')).toHaveValue('QA note');
  });

  test('a negative estimate is rejected', async ({ page }) => {
    await openPage(page, '/work?item=98324');
    await details(page).getByLabel('Estimate (days)').fill('-2');
    await details(page).getByRole('button', { name: 'Save details' }).click();
    await expect(details(page).getByLabel('Estimate (days)')).toHaveAttribute('aria-invalid', 'true');
  });

  test('the phone sheet opens from a row, scrolls to Save, and closes with Esc and with Close', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, '/work');
    const row = page.getByRole('list', { name: 'Work items' }).getByRole('button', { name: /QNDC/ });
    await row.click();
    await expect(page).toHaveURL(/item=93338/);
    const sheet = page.getByRole('dialog');
    const save = sheet.getByRole('button', { name: 'Save details' });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page).not.toHaveURL(/item=/);
    await row.click();
    await page.getByRole('button', { name: 'Close details' }).click();
    await expect(sheet).toBeHidden();
  });

  test('Sync now after 98324 moves to 16–17 Nov clears Aditiya’s overload', async ({ page }) => {
    const moved = await page.request.post('/api/dev/azure-devops/tasks/98324', {
      data: { start: '2026-11-16', end: '2026-11-17' },
    });
    expect(moved.ok()).toBe(true);
    await openPage(page, '/work');
    await page.getByRole('button', { name: 'Sync now' }).click();
    // The subtitle, not the toast: under `next dev` the first sync compiles for a while and the toast may be gone.
    await expect(page.getByText(/synced just now/).first()).toBeVisible({ timeout: SYNC_TIMEOUT_MS * 2 });
    await page.goto('/timeline?person=aditiya&month=2026-11');
    await expect(dayCell(page, 12)).toHaveAccessibleName(/^12 Nov: 100% booked$/);
    await page.goto('/');
    await expect(kpi(page, 'Overloaded')).toHaveText('0');
  });
});

test.describe('Overview', () => {
  test('resolving a Needs attention entry counts it and can be undone', async ({ page }) => {
    await openPage(page, '/');
    const card = page.getByRole('region', { name: 'Needs attention' });
    await card
      .getByRole('button', { name: /^Mark resolved: / })
      .first()
      .click();
    await expect(card).toContainText('1/6 resolved');
    await card.getByRole('button', { pressed: true }).first().click();
    await expect(card).toContainText('0/6 resolved');
  });

  test('hovering a Team load bar shows its value pill; the ring has a label', async ({ page }) => {
    await openPage(page, '/');
    await page
      .getByRole('region', { name: 'Team load' })
      .getByRole('button', { name: /^Vaibhav/ })
      .hover();
    await expect(page.getByRole('tooltip', { name: /^Vaibhav · \d+%$/ })).toBeVisible();
    await expect(page.locator('[data-slot="tooltip-content"] svg')).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Capacity this week' }).getByRole('img'),
    ).toHaveAccessibleName(/\d+.*days/);
  });

  test('the Team load pill stays inside its card', async ({ page }) => {
    await openPage(page, '/');
    const card = await page.getByRole('region', { name: 'Team load' }).boundingBox();
    const pill = await page.getByRole('tooltip', { name: /on 12–13 Nov/ }).boundingBox();
    expect(pill!.x).toBeGreaterThanOrEqual(card!.x);
    await expect(page.locator('[data-slot="tooltip-content"] svg')).toHaveCount(0);
  });
});
