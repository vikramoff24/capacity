import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// The live project needs the Clerk keys and test user from .env.local (Next.js loads it for the app itself).
const LOCAL_ENV_FILE = '.env.local';
if (existsSync(LOCAL_ENV_FILE)) process.loadEnvFile(LOCAL_ENV_FILE);

/**
 * `pnpm e2e` sets NEXT_PUBLIC_APP_MODE=mock: Playwright then starts `pnpm dev:mock` (no database, Clerk or
 * secrets) on its own port, so a live dev server on the other port is never reused by mistake.
 */
const IS_MOCK = process.env.NEXT_PUBLIC_APP_MODE === 'mock';
const PORT = IS_MOCK ? 3101 : 3100;
const BASE_URL = `http://localhost:${PORT}`;
const DEV_COMMAND = IS_MOCK ? 'pnpm dev:mock' : 'pnpm dev';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // Mock mode has one in-memory database per server, and specs reset and change it (`/api/dev/reset`, a moved
  // Azure DevOps ticket, a nudged item): run them one at a time so no spec sees another's half-done changes.
  workers: IS_MOCK ? 1 : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: BASE_URL, trace: 'on-first-retry' },
  projects: [
    {
      name: 'mock',
      testIgnore: /live\//,
      use: { ...devices['Desktop Chrome'] },
    },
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
    command: `${DEV_COMMAND} --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
