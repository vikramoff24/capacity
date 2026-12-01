import { clerkSetup } from '@clerk/testing/playwright';
import { test as setup } from '@playwright/test';

// Fetches a Clerk testing token (needs CLERK_SECRET_KEY / NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY in the env).
setup.describe.configure({ mode: 'serial' });

setup('global setup', async () => {
  await clerkSetup();
});
