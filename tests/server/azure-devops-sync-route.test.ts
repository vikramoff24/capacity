/** `GET /api/cron/azure-devops-sync`: the cron secret, every connected team, and the error body. */
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { GET, POST } from '@/app/api/cron/azure-devops-sync/route';
import type { Database } from '@/db/client';
import { integrationConnections } from '@/db/schema';
import { handleAzureDevOpsSyncCron, runAzureDevOpsSyncJob } from '@/server/azure-devops-sync-job';

import { seedOrg } from '../db/org-fixture';
import { setupSyncFixture, spyLogger } from '../integrations/sync-fixture';

const SECRET = 'a-cron-secret-of-sixteen-plus';

vi.mock('@/env', () => ({
  env: {
    CRON_SECRET: 'a-cron-secret-of-sixteen-plus',
    TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  },
}));
vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));

const f = setupSyncFixture();

const cron = (authorization?: string) =>
  new Request('http://localhost/api/cron/azure-devops-sync', {
    headers: authorization === undefined ? {} : { authorization },
  });

describe('GET /api/cron/azure-devops-sync', () => {
  it('refuses a request without the cron secret', async () => {
    for (const request of [cron(), cron('Bearer wrong-secret-of-the-same-size')]) {
      const res = await GET(request);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: { code: 'UNAUTHORIZED', message: 'Missing or invalid cron secret.' },
      });
    }
  });

  it('syncs every connected team, skipping stopped connections and teams without one', async () => {
    const connected = await f.connectedTeam();
    const stopped = await f.connectedTeam();
    await seedOrg(f.db(), 'no_connection');
    const conn = await f.connection(stopped);
    await f.org(stopped).update(integrationConnections, conn.id, { status: 'stopped' });

    const res = await POST(cron(`Bearer ${SECRET}`));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ teams: 2, ok: 1, partial: 0, failed: 0, skipped: 1, errors: 0 });
    expect(await f.syncedItems(connected)).toHaveLength(11);
    expect(await f.syncedItems(stopped)).toHaveLength(0);
  });

  it('answers 500 with an error body when a team’s sync fails on our side', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    await f.org(a).update(integrationConnections, conn.id, { tokenTag: 'AAAAAAAAAAAAAAAAAAAAAA==' });

    const res = await GET(cron(`Bearer ${SECRET}`));

    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('UNEXPECTED');
    expect(body.error.message).toMatch(/failed for 1 of \d+ teams/);
  });
});

/** The test database with one method failing, as a lost connection would. */
function failing(method: 'transaction' | 'select'): Database {
  return new Proxy(f.db(), {
    get: (target, prop, receiver) =>
      prop === method
        ? () => {
            throw new Error('connection lost');
          }
        : Reflect.get(target, prop, receiver),
  });
}

describe('runAzureDevOpsSyncJob', () => {
  it('logs a team whose sync threw and carries on with the others', async () => {
    await f.connectedTeam();
    const { log, lines } = spyLogger();
    const result = await runAzureDevOpsSyncJob({ db: failing('transaction'), log }, 'req-1');
    expect(result.errors).toBeGreaterThan(0);
    expect(result.errors).toBe(result.teams - result.skipped);
    expect(lines.some((l) => l.includes('azure_devops.sync.team_failed'))).toBe(true);
  });

  it('answers 500 when the job cannot start', async () => {
    const { log } = spyLogger();
    const res = await handleAzureDevOpsSyncCron(cron(`Bearer ${SECRET}`), {
      db: failing('select'),
      log,
      secret: SECRET,
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: { code: 'UNEXPECTED', message: 'The Azure DevOps sync could not run.' },
    });
  });
});
