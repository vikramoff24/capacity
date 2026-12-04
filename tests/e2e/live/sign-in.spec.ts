import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';
import { expect, test } from '@playwright/test';

function testUserEmail(): string {
  const email = process.env.CLERK_TEST_USER_EMAIL;
  if (!email) throw new Error('Set CLERK_TEST_USER_EMAIL');
  return email;
}

test.describe('sign-in', () => {
  test.beforeEach(async ({ page }) => {
    await setupClerkTestingToken({ page });
  });

  test('a signed-out visit to / lands on /sign-in', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('a signed-out visit to /sign-up renders Clerk sign-up', async ({ page }) => {
    await page.goto('/sign-up');
    await expect(page).toHaveURL(/\/sign-up/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('signing in completes first-team setup when needed, lands on / and keeps theme across reload', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await clerk.signIn({ page, emailAddress: testUserEmail() });
    await page.goto('/');

    if (/\/onboarding\/team/.test(page.url())) {
      await page.getByLabel('Team name').fill('E2E Team');
      await page.getByRole('button', { name: 'Create team' }).click();
    }

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: /open user menu/i })).toBeVisible();

    const html = page.locator('html');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(async () => {
      await page.getByRole('button', { name: 'Toggle theme' }).click();
      await expect(html).toHaveClass(/\bdark\b/, { timeout: 1_000 });
    }).toPass({ timeout: 10_000 });

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
  });
});
