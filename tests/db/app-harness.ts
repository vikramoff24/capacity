/**
 * Shared state for tests that call the real server actions and route handlers. In the test file:
 *
 *   vi.mock('@/server/auth', async () => (await import('../db/app-harness')).mockAuth());
 *   vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));
 *
 * then set `harness.db` and `harness.session` before calling them.
 */
import type { Database } from '@/db/client';
import type { OrgContext } from '@/server/auth';

export const harness: { db: Database | undefined; session: OrgContext } = {
  db: undefined,
  session: { clerkUserId: 'user_test', orgId: '00000000-0000-0000-0000-000000000000' },
};

/** `@/server/auth` with `requireOrg()` resolving to `harness.session` (no Clerk). */
export const mockAuth = () => ({ requireOrg: () => Promise.resolve(harness.session) });

/** `@/db/client` with `getDb()` returning `harness.db` (a PGlite test database). */
export const mockClient = (original: object) => ({
  ...original,
  getDb: () => {
    if (!harness.db) throw new Error('Set harness.db first');
    return harness.db;
  },
});

/** A GET request to a read-API path. */
export const getRequest = (path: string) => new Request(`http://localhost/api/v1/${path}`);
