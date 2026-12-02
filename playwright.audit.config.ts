import { defineConfig, devices } from '@playwright/test';

/**
 * QA audit runs (tests/e2e/ui-audit.spec.ts and tests/e2e/qa-walkthrough.spec.ts) against a mock-mode server on
 * port 3300, so they never collide with `pnpm e2e` (3101) or a dev server. Build first for stable timing:
 * `NEXT_PUBLIC_APP_MODE=mock pnpm build && pnpm exec playwright test -c playwright.audit.config.ts`.
 * Set AUDIT_DEV=1 to use `next dev` instead (dev-only console warnings show up there).
 */
const PORT = 3300;
const BASE_URL = `http://localhost:${PORT}`;
const COMMAND = process.env.AUDIT_DEV
  ? `pnpm exec next dev --turbopack --port ${PORT}`
  : `pnpm exec next start --port ${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /(ui-audit|qa-walkthrough[\w-]*)\.spec\.ts/,
  fullyParallel: true,
  workers: process.env.AUDIT_WORKERS ? Number(process.env.AUDIT_WORKERS) : 4,
  reporter: [['list'], ['json', { outputFile: 'qa-artifacts/audit-results.json' }]],
  outputDir: 'qa-artifacts/test-results',
  timeout: 60_000,
  use: { ...devices['Desktop Chrome'], baseURL: BASE_URL, trace: 'retain-on-failure' },
  webServer: {
    command: COMMAND,
    url: BASE_URL,
    env: { NEXT_PUBLIC_APP_MODE: 'mock' },
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
