/** The "Sync now" server action against PGlite and the simulated Azure DevOps. */
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { integrationConnections, syncRuns } from '@/db/schema';
import { syncNow } from '@/features/settings';

import { harness } from '../db/app-harness';
import { seedOrg } from '../db/org-fixture';
import { setupSyncFixture } from '../integrations/sync-fixture';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));
vi.mock('@/server/auth', async () => (await import('../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));

const f = setupSyncFixture();

describe('syncNow', () => {
  it('syncs the team now as a manual run', async () => {
    const a = await f.connectedTeam();
    const result = await syncNow({ teamId: a.teamId });
    expect(result).toMatchObject({ ok: true, data: { status: 'ok', markedMissing: 0, problems: 0 } });
    expect(await f.syncedItems(a)).toHaveLength(11);
    expect(await f.runs(a)).toMatchObject([{ trigger: 'manual', outcome: 'ok' }]);
    expect(await syncNow({})).toMatchObject({ ok: true, data: { status: 'ok', created: 0 } });
  });

  it('reports a sync already running', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    await f
      .org(a)
      .insert(syncRuns, [
        { connectionId: conn.id, startedAt: new Date(), trigger: 'schedule', outcome: 'failed' },
      ]);
    expect(await syncNow({})).toEqual({
      ok: true,
      data: { status: 'running', created: 0, updated: 0, markedMissing: 0, problems: 0 },
    });
  });

  it('returns Azure DevOps’ error, then that syncing has stopped', async () => {
    await f.connectedTeam();
    f.ado.setScenario('ado-unauthorized');
    expect(await syncNow({})).toMatchObject({
      ok: false,
      code: 'UNAUTHORIZED',
      message: expect.stringContaining("didn't accept the token"),
    });
    expect(await syncNow({})).toMatchObject({
      ok: false,
      code: 'UNAUTHORIZED',
      message: expect.stringContaining('Syncing has stopped'),
    });
  });

  it('returns UNEXPECTED when the run fails on our side', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    await f.org(a).update(integrationConnections, conn.id, { tokenTag: 'AAAAAAAAAAAAAAAAAAAAAA==' });
    expect(await syncNow({})).toMatchObject({ ok: false, code: 'UNEXPECTED' });
  });

  it('returns NOT_FOUND for a team without a connection, and INVALID_INPUT for a bad team id', async () => {
    const a = await seedOrg(f.db(), 'sync_now_unconnected');
    harness.session = { clerkUserId: a.clerkUserId, orgId: a.orgId };
    expect(await syncNow({})).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(await syncNow({ teamId: 'nope' })).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  });
});
