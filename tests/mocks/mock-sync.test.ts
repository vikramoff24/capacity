/**
 * Mock mode runs the read-only Azure DevOps sync end to end: the seeded connection (fake token, mock key) talks
 * to the simulated Azure DevOps on the shared MSW server; editing a ticket through the dev route and syncing
 * (Sync now, or the cron route with the mock secret) updates the item in the in-memory database.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => {
    throw new Error('Clerk must not be called in mock mode');
  },
  clerkClient: () => {
    throw new Error('Clerk must not be called in mock mode');
  },
}));

const MOCK_DB_TIMEOUT = { timeout: 30_000 };

const post = (path: string, body: unknown) =>
  new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

beforeAll(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'mock');
  for (const name of ['DATABASE_URL', 'CRON_SECRET', 'TOKEN_ENCRYPTION_KEY', 'APP_TODAY']) {
    vi.stubEnv(name, undefined);
  }
});
afterAll(() => vi.unstubAllEnvs());

async function editTicket(body: object) {
  const { POST } = await import('@/app/api/dev/azure-devops/tasks/[id]/route');
  const response = await POST(post('/api/dev/azure-devops/tasks/98324', body), {
    params: Promise.resolve({ id: '98324' }),
  });
  expect(response.status).toBe(200);
}

async function datesOf98324() {
  const [{ requireOrg }, { getDb }, { scoped }, { workItems }] = await Promise.all([
    import('@/server/auth'),
    import('@/db/client'),
    import('@/db/scoped'),
    import('@/db/schema'),
  ]);
  const { orgId } = await requireOrg();
  const [row] = await scoped(orgId, getDb()).select(workItems, eq(workItems.externalId, '98324'));
  return { start: row?.startDate, end: row?.endDate, source: row?.source };
}

describe('Azure DevOps sync in mock mode', MOCK_DB_TIMEOUT, () => {
  it('Sync now picks up a ticket edited in the simulated Azure DevOps', async () => {
    const reset = (await import('@/app/api/dev/reset/route')).POST;
    expect((await reset()).status).toBe(200);
    const { syncNow } = await import('@/features/settings');

    const first = await syncNow({});
    expect(first).toMatchObject({ ok: true, data: { status: 'ok' } });
    expect(await datesOf98324()).toEqual({ start: '2026-11-12', end: '2026-11-13', source: 'azure_devops' });

    await editTicket({ start: '2026-11-16', end: '2026-11-17' });
    const second = await syncNow({});
    expect(second).toMatchObject({ ok: true, data: { status: 'ok' } });
    expect(second.ok && second.data.updated).toBeGreaterThanOrEqual(1);
    expect(await datesOf98324()).toMatchObject({ start: '2026-11-16', end: '2026-11-17' });
  });

  it('the cron route syncs with the mock secret and refuses without it', async () => {
    const [{ GET }, { MOCK_CRON_SECRET }] = await Promise.all([
      import('@/app/api/cron/azure-devops-sync/route'),
      import('@/mocks/mode'),
    ]);
    const cron = (secret: string) =>
      GET(
        new Request('http://localhost/api/cron/azure-devops-sync', {
          headers: { authorization: `Bearer ${secret}` },
        }),
      );
    expect((await cron('wrong-secret')).status).toBe(401);

    await editTicket({ start: '2026-11-18', end: '2026-11-19' });
    const response = await cron(MOCK_CRON_SECRET);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ teams: 1, ok: 1, errors: 0 });
    expect(await datesOf98324()).toMatchObject({ start: '2026-11-18', end: '2026-11-19' });
  });

  it('uses MOCK_CRON_SECRET in mock mode even when CRON_SECRET is set in .env.local', async () => {
    vi.stubEnv('CRON_SECRET', 'live-cron-secret-from-env-local');
    vi.resetModules();
    const [{ GET }, { MOCK_CRON_SECRET }] = await Promise.all([
      import('@/app/api/cron/azure-devops-sync/route'),
      import('@/mocks/mode'),
    ]);
    const response = await GET(
      new Request('http://localhost/api/cron/azure-devops-sync', {
        headers: { authorization: `Bearer ${MOCK_CRON_SECRET}` },
      }),
    );
    expect(response.status).toBe(200);
  });
});
