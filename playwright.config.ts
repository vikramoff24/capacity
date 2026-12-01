import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

// The live project needs the Clerk keys and test user from .env.local (Next.js loads it for the app itself).
const LOCAL_ENV_FILE = '.env.local';
if (existsSync(LOCAL_ENV_FILE)) process.loadEnvFile(LOCAL_ENV_FILE);

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: BASE_URL, trace: 'on-first-retry' },
  projects: [
    {
      name: 'live-setup',
      testMatch: /global\.setup\.ts/,
      testDir: './tests/e2e/live',
    },
    {
      name: 'live',
      testDir: './tests/e2e/live',
      testIgnore: /global\.setup\.ts/,
      dependencies: ['live-setup'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
