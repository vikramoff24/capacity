/**
 * The one switch for mock mode: `NEXT_PUBLIC_APP_MODE = 'live' | 'mock'` (default `live`). In mock mode the app
 * runs with no database, Clerk or Azure DevOps: an in-memory seeded database, a mock user and MSW scenarios
 * (plan, Task 11). Read the mode only through `isMockMode()`. This module stays tiny and import-free because
 * live code (env, database client, auth, middleware) asks it on every request.
 */
export const APP_MODES = ['live', 'mock'] as const;
export type AppMode = (typeof APP_MODES)[number];

/** "Today" in mock mode unless `APP_TODAY` says otherwise (the canvas and the e2e use 10 Nov 2026). */
export const MOCK_TODAY = '2026-11-10';

/**
 * The fixed token encryption key mock mode uses instead of `TOKEN_ENCRYPTION_KEY` (32 bytes, base64). It guards
 * only the fake Azure DevOps token of the in-memory database, so it is not a secret.
 */
export const MOCK_TOKEN_ENCRYPTION_KEY = 'Y2FwYWNpdHktcGxhbm5lci1tb2NrLW1vZGUta2V5ISE=';

/**
 * The cron secret in mock mode when `CRON_SECRET` is unset, so the cron routes (snapshot, Azure DevOps sync) can
 * be called locally: `Authorization: Bearer mock-cron-secret-not-a-secret`. Not a secret.
 */
export const MOCK_CRON_SECRET = 'mock-cron-secret-not-a-secret';

/** What the user menu shows in mock mode (Task 15 renders the menu). */
export const MOCK_USER_NAME = 'Mock user';

export const MOCK_IN_PRODUCTION_MESSAGE =
  'Mock mode cannot run in production. Set NEXT_PUBLIC_APP_MODE=live.';

/**
 * Whether the app runs in mock mode. `process.env.NEXT_PUBLIC_APP_MODE` is written out in full so Next.js
 * inlines it in browser bundles.
 */
export function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_APP_MODE === 'mock';
}

/** Throws when mock mode is asked for in production (`APP_ENV=production`). */
export function assertModeAllowed({
  mode,
  appEnv,
}: {
  mode: string | undefined;
  appEnv: string | undefined;
}) {
  if (mode === 'mock' && appEnv === 'production') throw new Error(MOCK_IN_PRODUCTION_MESSAGE);
}
