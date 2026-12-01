/**
 * Task 11 mock mode: one switch (`NEXT_PUBLIC_APP_MODE`), refused in production, no secrets needed, mock auth
 * without Clerk, an in-memory seeded database and dev routes that exist only in mock mode.
 */
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SEED } from '@/db/seed';

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => {
    throw new Error('Clerk must not be called in mock mode');
  },
  clerkClient: () => {
    throw new Error('Clerk must not be called in mock mode');
  },
  clerkMiddleware: () => () => {
    throw new Error('Clerk must not be called in mock mode');
  },
  createRouteMatcher: () => () => false,
}));

const PRODUCTION_MESSAGE = 'Mock mode cannot run in production. Set NEXT_PUBLIC_APP_MODE=live.';
const SECRETS = [
  'DATABASE_URL',
  'CLERK_SECRET_KEY',
  'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
  'CRON_SECRET',
  'TOKEN_ENCRYPTION_KEY',
  'APP_TODAY',
];

/** Migrating and seeding the in-memory database takes seconds, more under coverage. */
const MOCK_DB_TIMEOUT = { timeout: 30_000 };

const useMode = (mode: string | undefined) => vi.stubEnv('NEXT_PUBLIC_APP_MODE', mode);

const withoutSecrets = () => {
  for (const name of SECRETS) vi.stubEnv(name, undefined);
};

const post = (path: string, body?: unknown) =>
  new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const routeParams = (id: string) => ({ params: Promise.resolve({ id }) });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('isMockMode', () => {
  it('is false by default', async () => {
    useMode(undefined);
    const { isMockMode } = await import('@/mocks/mode');
    expect(isMockMode()).toBe(false);
  });

  it('is true with NEXT_PUBLIC_APP_MODE=mock', async () => {
    useMode('mock');
    const { isMockMode } = await import('@/mocks/mode');
    expect(isMockMode()).toBe(true);
  });

  it('is false for live or anything else', async () => {
    const { isMockMode } = await import('@/mocks/mode');
    useMode('live');
    expect(isMockMode()).toBe(false);
    useMode('MOCK');
    expect(isMockMode()).toBe(false);
  });
});

describe('env safety', () => {
  it('refuses mock mode in production with the exact message', async () => {
    const { assertModeAllowed } = await import('@/mocks/mode');
    expect(() => assertModeAllowed({ mode: 'mock', appEnv: 'production' })).toThrow(PRODUCTION_MESSAGE);
    expect(() => assertModeAllowed({ mode: 'live', appEnv: 'production' })).not.toThrow();
    expect(() => assertModeAllowed({ mode: 'mock', appEnv: 'preview' })).not.toThrow();
  });

  it('env validation refuses mock + APP_ENV=production, even when validation is skipped', async () => {
    useMode('mock');
    vi.stubEnv('APP_ENV', 'production');
    await expect(import('@/env')).rejects.toThrow(PRODUCTION_MESSAGE);
  });

  it('mock mode starts with no secrets at all', async () => {
    vi.stubEnv('SKIP_ENV_VALIDATION', '');
    useMode('mock');
    withoutSecrets();
    const { env } = await import('@/env');
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.NEXT_PUBLIC_APP_MODE).toBe('mock');
  });

  it('live mode still requires the secrets', async () => {
    vi.stubEnv('SKIP_ENV_VALIDATION', '');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    useMode('live');
    withoutSecrets();
    await expect(import('@/env')).rejects.toThrow(/Invalid environment variables/);
  });
});

describe('mock mode defaults', () => {
  it('today is 10 Nov 2026 unless APP_TODAY overrides it', async () => {
    useMode('mock');
    vi.stubEnv('APP_TODAY', undefined);
    const { getToday } = await import('@/lib/today');
    expect(getToday('Asia/Kolkata')).toBe('2026-11-10');
    expect(getToday('Asia/Kolkata', { appToday: '2026-11-20' })).toBe('2026-11-20');
  });

  it('getDb refuses to hand out the mock database before it is ready', async () => {
    useMode('mock');
    const { getDb, setMockDb } = await import('@/db/client');
    setMockDb(undefined);
    expect(() => getDb()).toThrow(/mock database is not ready/);
  });
});

describe('requireOrg in mock mode', MOCK_DB_TIMEOUT, () => {
  it('resolves the seeded user and organisation without calling Clerk', async () => {
    useMode('mock');
    withoutSecrets();
    const { requireOrg } = await import('@/server/auth');
    const ctx = await requireOrg();
    const [{ getDb }, { findOrganisationId }] = await Promise.all([
      import('@/db/client'),
      import('@/db/organisations'),
    ]);
    expect(ctx).toEqual({
      clerkUserId: SEED.clerkUserId,
      orgId: await findOrganisationId(getDb(), SEED.clerkOrgId),
    });
  });

  it('the in-memory database holds the November team and a connected Azure DevOps connection', async () => {
    useMode('mock');
    withoutSecrets();
    const { requireOrg } = await import('@/server/auth');
    const { orgId } = await requireOrg();
    const [{ getDb }, { scoped }, schema, { decryptToken }, { MOCK_ADO_TOKEN }] = await Promise.all([
      import('@/db/client'),
      import('@/db/scoped'),
      import('@/db/schema'),
      import('@/integrations/crypto'),
      import('@/integrations/azure-devops/mock-connection'),
    ]);
    const org = scoped(orgId, getDb());
    expect(await org.select(schema.people)).toHaveLength(6);
    const [connection] = await org.select(schema.integrationConnections);
    expect(connection?.status).toBe('connected');
    expect(connection?.tokenLast4).toBe(MOCK_ADO_TOKEN.slice(-4));
    const token = decryptToken({
      ciphertext: connection?.tokenCiphertext ?? '',
      iv: connection?.tokenIv ?? '',
      tag: connection?.tokenTag ?? '',
    });
    expect(token).toBe(MOCK_ADO_TOKEN);
  });
});

describe('dev routes', MOCK_DB_TIMEOUT, () => {
  it('POST /api/dev/reset is 404 in live mode', async () => {
    useMode('live');
    const { POST } = await import('@/app/api/dev/reset/route');
    expect((await POST()).status).toBe(404);
  });

  it('POST /api/dev/azure-devops/tasks/:id is 404 in live mode', async () => {
    useMode('live');
    const { POST } = await import('@/app/api/dev/azure-devops/tasks/[id]/route');
    const response = await POST(
      post('/api/dev/azure-devops/tasks/98324', { state: 'Active' }),
      routeParams('98324'),
    );
    expect(response.status).toBe(404);
  });

  it('POST /api/dev/work-items/:id is 404 in live mode', async () => {
    useMode('live');
    const { POST } = await import('@/app/api/dev/work-items/[id]/route');
    const response = await POST(
      post('/api/dev/work-items/98324', { start: '2026-11-16' }),
      routeParams('98324'),
    );
    expect(response.status).toBe(404);
  });

  it('in mock mode a nudged work item keeps its dates until /api/dev/reset reseeds', async () => {
    useMode('mock');
    withoutSecrets();
    const nudge = (await import('@/app/api/dev/work-items/[id]/route')).POST;
    const reset = (await import('@/app/api/dev/reset/route')).POST;
    const { requireOrg } = await import('@/server/auth');
    const [{ getDb }, { scoped }, { workItems }] = await Promise.all([
      import('@/db/client'),
      import('@/db/scoped'),
      import('@/db/schema'),
    ]);
    const item98324 = async () => {
      const { orgId } = await requireOrg();
      const [row] = await scoped(orgId, getDb()).select(workItems, eq(workItems.externalId, '98324'));
      return { start: row?.startDate, end: row?.endDate };
    };

    const nudged = await nudge(
      post('/api/dev/work-items/98324', { start: '2026-11-16', end: '2026-11-17' }),
      routeParams('98324'),
    );
    expect(nudged.status).toBe(200);
    expect(await item98324()).toEqual({ start: '2026-11-16', end: '2026-11-17' });

    expect((await reset()).status).toBe(200);
    expect(await item98324()).toEqual({ start: '2026-11-12', end: '2026-11-13' });
  });

  it('in mock mode POST /api/dev/work-items/:id rejects end before start and unknown items', async () => {
    useMode('mock');
    withoutSecrets();
    const { POST } = await import('@/app/api/dev/work-items/[id]/route');
    const backwards = await POST(
      post('/api/dev/work-items/98324', { start: '2026-11-17', end: '2026-11-16' }),
      routeParams('98324'),
    );
    expect(backwards.status).toBe(422);
    expect(await backwards.json()).toMatchObject({ error: { code: 'END_BEFORE_START' } });
    const unknown = await POST(post('/api/dev/work-items/1', { start: '2026-11-16' }), routeParams('1'));
    expect(unknown.status).toBe(404);
  });

  it('in mock mode POST /api/dev/azure-devops/tasks/:id edits the simulated ticket', async () => {
    useMode('mock');
    const { POST } = await import('@/app/api/dev/azure-devops/tasks/[id]/route');
    const { getMockAdo } = await import('@/mocks/mock-ado');
    const response = await POST(
      post('/api/dev/azure-devops/tasks/98324', {
        start: '2026-11-16',
        end: '2026-11-17',
        state: 'Active',
        assignee: 'Yasir',
        remainingWork: 12,
      }),
      routeParams('98324'),
    );
    expect(response.status).toBe(200);
    const fields = getMockAdo().store.get(98324)?.fields;
    expect(fields).toMatchObject({
      'Microsoft.VSTS.Scheduling.StartDate': '2026-11-15T18:30:00Z',
      'Microsoft.VSTS.Scheduling.FinishDate': '2026-11-16T18:30:00Z',
      'System.State': 'Active',
      'System.AssignedTo': { displayName: 'Yasir', uniqueName: 'yasir@example.com' },
      'Microsoft.VSTS.Scheduling.RemainingWork': 12,
    });
    const missing = await POST(post('/api/dev/azure-devops/tasks/1', { state: 'Active' }), routeParams('1'));
    expect(missing.status).toBe(404);
    const invalid = await POST(
      post('/api/dev/azure-devops/tasks/98324', { start: 'soon' }),
      routeParams('98324'),
    );
    expect(invalid.status).toBe(400);
    getMockAdo().store.reset();
  });
});
