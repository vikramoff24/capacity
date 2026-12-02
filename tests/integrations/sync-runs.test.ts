/** The sync's runs: failures, the stopped connection and the no-overlap lock. */
import { http } from 'msw';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { integrationConnections, syncRuns } from '@/db/schema';
import { AdoError, createAzureDevOpsClient } from '@/integrations/azure-devops/client';
import { startRun } from '@/integrations/azure-devops/sync-runs';
import type { AdoConnectionConfig } from '@/integrations/azure-devops/types';

import { at, setupSyncFixture, spyLogger, TOKEN } from './sync-fixture';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));

const f = setupSyncFixture();

describe('sync failures', () => {
  it('stops the connection on ado-unauthorized, and skips the next run', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    f.ado.setScenario('ado-unauthorized');
    expect(await f.sync(a, 5)).toMatchObject({ status: 'failed', errorCode: 'UNAUTHORIZED' });
    expect(await f.connection(a)).toMatchObject({
      status: 'stopped',
      lastErrorCode: 'UNAUTHORIZED',
      lastSuccessAt: at(0),
    });
    expect((await f.runs(a)).filter((r) => r.outcome === 'failed')).toMatchObject([
      { errorCode: 'UNAUTHORIZED' },
    ]);
    f.ado.requests.length = 0;
    expect(await f.sync(a, 10)).toEqual({ status: 'skipped', reason: 'stopped' });
    expect(f.ado.requests).toHaveLength(0);
    expect(await f.runs(a)).toHaveLength(2);
  });

  it('records a passing failure (rate limit, outage) and leaves the connection connected', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    const busy = (config: AdoConnectionConfig) => ({
      ...createAzureDevOpsClient(config),
      queryTaskIds: () => Promise.reject(new AdoError('RATE_LIMITED', 'Azure DevOps answered 429', 429)),
    });
    expect(await f.sync(a, 5, { createClient: busy })).toMatchObject({
      status: 'failed',
      errorCode: 'RATE_LIMITED',
    });
    expect(await f.connection(a)).toMatchObject({
      status: 'connected',
      lastErrorCode: 'RATE_LIMITED',
      lastSuccessAt: at(0),
    });
    expect(await f.sync(a, 10)).toMatchObject({ status: 'ok' });
    expect(await f.connection(a)).toMatchObject({ lastErrorCode: null, lastSuccessAt: at(10) });
  });

  it('records an unexpected failure as UNEXPECTED without its message', async () => {
    const a = await f.connectedTeam();
    const { log, lines } = spyLogger();
    const broken = () => {
      throw new Error(`secret detail ${TOKEN}`);
    };
    expect(await f.sync(a, 0, { createClient: broken, log })).toMatchObject({
      status: 'failed',
      errorCode: 'UNEXPECTED',
    });
    expect(lines.join('')).not.toContain(TOKEN);
    expect(await f.connection(a)).toMatchObject({ status: 'connected', lastSuccessAt: null });
    expect(await f.runs(a)).toMatchObject([{ outcome: 'failed', errorCode: 'UNEXPECTED' }]);
  });

  it('skips a team without a connection, and an expired connection', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    await f.org(a).update(integrationConnections, conn.id, { tokenExpiresOn: '2026-11-09' });
    expect(await f.sync(a, 0)).toEqual({ status: 'skipped', reason: 'stopped' });
    await f.org(a).remove(integrationConnections, conn.id);
    expect(await f.sync(a, 0)).toEqual({ status: 'skipped', reason: 'no_connection' });
  });
});

describe('no overlapping runs', () => {
  it('runs only one of two concurrent runs', async () => {
    const a = await f.connectedTeam();
    let entered: () => void = () => undefined;
    let release: () => void = () => undefined;
    const reached = new Promise<void>((resolve) => (entered = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    // Holds the first run inside Azure DevOps (after it took the lock) until the second has been tried.
    f.ado.server.use(
      http.post(
        'https://dev.azure.com/:organization/:project/_apis/wit/wiql',
        async () => {
          entered();
          await gate;
        },
        { once: true },
      ),
    );
    const first = f.sync(a, 0);
    await reached;
    expect(await f.sync(a, 0)).toEqual({ status: 'skipped', reason: 'running' });
    release();
    expect(await first).toMatchObject({ status: 'ok' });
    expect(await f.runs(a)).toHaveLength(1);
  });

  it('treats an unfinished run as the lock only for SYNC_LOCK_MINUTES', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    await f
      .org(a)
      .insert(syncRuns, [
        { connectionId: conn.id, startedAt: at(-3), trigger: 'schedule', outcome: 'failed' },
      ]);
    expect(await f.sync(a, 0)).toEqual({ status: 'skipped', reason: 'running' });
    expect(await f.sync(a, 2)).toMatchObject({ status: 'ok' });
  });

  it('skips when the connection was stopped while the run waited for the lock', async () => {
    const a = await f.connectedTeam();
    const conn = await f.connection(a);
    const stale = { ...conn };
    await f.org(a).update(integrationConnections, conn.id, { status: 'stopped' });
    expect(await startRun(f.db(), stale, { trigger: 'manual', now: at(0) })).toEqual({ skipped: 'stopped' });
    await f.org(a).remove(integrationConnections, conn.id);
    expect(await startRun(f.db(), stale, { trigger: 'manual', now: at(0) })).toEqual({
      skipped: 'no_connection',
    });
  });
});
