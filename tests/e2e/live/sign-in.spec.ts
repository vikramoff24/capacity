import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';
import { expect, test } from '@playwright/test';

function testUser(): { identifier: string; password: string } {
  const identifier = process.env.CLERK_TEST_USER_EMAIL;
  const password = process.env.CLERK_TEST_USER_PASSWORD;
  if (!identifier || !password) throw new Error('Set CLERK_TEST_USER_EMAIL and CLERK_TEST_USER_PASSWORD');
  return { identifier, password };
}

test.describe('sign-in', () => {
  test.beforeEach(async ({ page }) => {
    await setupClerkTestingToken({ page });
  });

  test('a signed-out visit to / lands on /sign-in', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('signing in lands on / and the theme choice survives a reload', async ({ page }) => {
    await page.goto('/sign-in');
    await clerk.signIn({ page, signInParams: { strategy: 'password', ...testUser() } });
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);

    const html = page.locator('html');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/\bdark\b/);
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
  });
});
