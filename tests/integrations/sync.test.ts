/** The polling sync against PGlite and the simulated Azure DevOps (MSW); never the network. */
import { and, eq } from 'drizzle-orm';
import { http } from 'msw';
import { randomBytes } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Database } from '@/db/client';
import { loadEngineInput } from '@/db/load-input';
import { allocations, integrationConnections, syncRuns, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { snapshotRows } from '@/engine/snapshot';
import { removeAllocation, setAllocation, updateWorkItem } from '@/features/work-items';
import { AdoError, createAzureDevOpsClient } from '@/integrations/azure-devops/client';
import { findConnection, upsertConnection } from '@/integrations/azure-devops/connection-store';
import { isReconcileDue, runAzureDevOpsSync, type SyncOptions } from '@/integrations/azure-devops/sync';
import { encryptToken, tokenLast4 } from '@/integrations/crypto';
import type { Logger } from '@/lib/logger';
import {
  adoDate,
  ADO_MOCK_AREA_PATH,
  ADO_MOCK_ORGANIZATION_URL,
  ADO_MOCK_PROJECT,
} from '@/mocks/azure-devops/state';

import { harness } from '../db/app-harness';
import { type SeededOrg, seedOrg } from '../db/org-fixture';
import { createTestDb, type TestDb } from '../db/test-db';
import { createAdoTestServer } from './ado-test-server';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));
vi.mock('@/server/auth', async () => (await import('../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));

const ado = createAdoTestServer();
const TOKEN = 'lead-pat-5f3a9c1e7b2d4f6a8c0e1b3d5f7a9c1e3b5d7f9a1c3eQ7xZ';
/** 10 Nov 2026, 10:00 in Asia/Kolkata. */
const T0 = Date.parse('2026-11-10T04:30:00Z');
const at = (minutes: number) => new Date(T0 + minutes * 60_000);
const NOVEMBER_TASKS = [
  '25982',
  '28143',
  '65988',
  '80021',
  '82174',
  '83869',
  '87628',
  '93338',
  '97810',
  '98324',
  '101010',
];

let testDb: TestDb;
let db: Database;
let orgCount = 0;

beforeAll(async () => {
  ado.server.listen({ onUnhandledRequest: 'error' });
  testDb = await createTestDb();
  db = testDb.db;
  harness.db = db;
});

afterEach(() => {
  ado.reset();
});

afterAll(async () => {
  ado.server.close();
  await testDb.close();
});

/** A seeded November team with its people but none of its Azure DevOps items, connected to the mock. */
async function connectedTeam(): Promise<SeededOrg> {
  orgCount += 1;
  const a = await seedOrg(db, `sync_${orgCount}`);
  const org = scoped(a.orgId, db);
  await org.removeWhere(workItems, eq(workItems.source, 'azure_devops'));
  const encrypted = encryptToken(TOKEN);
  await upsertConnection(org, {
    teamId: a.teamId,
    provider: 'azure_devops',
    organizationUrl: ADO_MOCK_ORGANIZATION_URL,
    project: ADO_MOCK_PROJECT,
    areaPath: ADO_MOCK_AREA_PATH,
    tokenCiphertext: encrypted.ciphertext,
    tokenIv: encrypted.iv,
    tokenTag: encrypted.tag,
    tokenLast4: tokenLast4(TOKEN),
    tokenExpiresOn: '2027-02-01',
  });
  harness.session = { clerkUserId: a.clerkUserId, orgId: a.orgId };
  return a;
}

const sync = (a: SeededOrg, minutes: number, more: Partial<SyncOptions> = {}) =>
  runAzureDevOpsSync(
    db,
    { orgId: a.orgId, teamId: a.teamId },
    { trigger: 'schedule', now: at(minutes), ...more },
  );

const syncedItems = (a: SeededOrg) =>
  scoped(a.orgId, db).select(workItems, eq(workItems.source, 'azure_devops'));

async function itemByExternalId(a: SeededOrg, externalId: string) {
  const [row] = await scoped(a.orgId, db).select(workItems, eq(workItems.externalId, externalId));
  if (!row) throw new Error(`No item ${externalId}`);
  return row;
}

async function connection(a: SeededOrg) {
  const row = await findConnection(scoped(a.orgId, db), a.teamId);
  if (!row) throw new Error('No connection');
  return row;
}

const runs = (a: SeededOrg) => scoped(a.orgId, db).select(syncRuns);

async function overloadedOn(a: SeededOrg, date: string, name: string): Promise<boolean> {
  const input = await loadEngineInput({ db, orgId: a.orgId, teamId: a.teamId, today: date });
  return snapshotRows(input, date).find((r) => r.personId === a.person(name))?.overloaded ?? false;
}

const batchIds = async () =>
  Promise.all(
    ado.requestsTo('/workitemsbatch').map(async (r) => ((await r.json()) as { ids: number[] }).ids),
  );

function spyLogger(): { log: Logger; lines: string[] } {
  const lines: string[] = [];
  const record = (level: string) => (msg: string, fields?: object) =>
    lines.push(JSON.stringify({ level, msg, ...fields }));
  const log: Logger = {
    debug: record('debug'),
    info: record('info'),
    warn: record('warn'),
    error: record('error'),
    child: () => log,
  };
  return { log, lines };
}

describe('runAzureDevOpsSync', () => {
  it('creates the 11 November Tasks on the first run, records the run and logs one line without the token', async () => {
    const a = await connectedTeam();
    const { log, lines } = spyLogger();
    const result = await sync(a, 0, { log });
    expect(result).toMatchObject({ status: 'ok', reconciled: true, markedMissing: 0, problems: 0 });
    const items = await syncedItems(a);
    expect(items.map((w) => w.externalId).sort()).toEqual([...NOVEMBER_TASKS].sort());
    expect(await itemByExternalId(a, '98324')).toMatchObject({
      title: 'New travel certificate in MVHI receipt',
      startDate: '2026-11-12',
      endDate: '2026-11-13',
      rawState: 'New',
      stateCategory: 'not_started',
      url: 'https://dev.azure.com/mock-org/Vidal%20International/_workitems/edit/98324',
    });
    const [allocation] = await scoped(a.orgId, db).select(
      allocations,
      eq(allocations.workItemId, (await itemByExternalId(a, '98324')).id),
    );
    expect(allocation?.personId).toBe(a.person('Aditiya'));
    expect(await runs(a)).toMatchObject([
      { trigger: 'schedule', outcome: 'ok', startedAt: at(0), markedMissing: 0, errorCode: null },
    ]);
    expect((await runs(a))[0]?.finishedAt).not.toBeNull();
    expect(await connection(a)).toMatchObject({
      lastSuccessAt: at(0),
      lastErrorCode: null,
      status: 'connected',
    });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
      level: 'info',
      msg: 'azure_devops.sync',
      status: 'ok',
    });
    expect(lines.join('')).not.toContain(TOKEN);
    expect(await overloadedOn(a, '2026-11-12', 'Aditiya')).toBe(true);
  });

  it('updates only the Task that changed in Azure DevOps', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    const before = new Map((await syncedItems(a)).map((w) => [w.externalId, w.updatedAt.getTime()]));
    ado.store.update(
      98324,
      {
        'Microsoft.VSTS.Scheduling.StartDate': adoDate('2026-11-16'),
        'Microsoft.VSTS.Scheduling.FinishDate': adoDate('2026-11-17'),
      },
      at(1),
    );
    ado.requests.length = 0;
    const result = await sync(a, 5);
    expect(result).toMatchObject({ status: 'ok', reconciled: false });
    expect(await batchIds()).toEqual([[98324]]);
    expect(await itemByExternalId(a, '98324')).toMatchObject({
      startDate: '2026-11-16',
      endDate: '2026-11-17',
    });
    for (const w of await syncedItems(a)) {
      if (w.externalId !== '98324') expect(w.updatedAt.getTime()).toBe(before.get(w.externalId));
    }
    expect(await overloadedOn(a, '2026-11-12', 'Aditiya')).toBe(false);
  });

  it('queries changes since the last success less the overlap', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    ado.requests.length = 0;
    await sync(a, 5);
    const [wiql] = ado.requestsTo('/wiql');
    const { query } = (await wiql!.json()) as { query: string };
    expect(query).toContain("[System.ChangedDate] >= '2026-11-10T04:25:00.000Z'");
    expect(await batchIds()).toEqual([]);
  });

  it('never overwrites the lead’s pinned %, notes or estimate', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    const item = await itemByExternalId(a, '98324');
    const org = scoped(a.orgId, db);
    await org.updateWhere(allocations, eq(allocations.workItemId, item.id), {
      pinnedPct: 50,
      startDate: '2026-11-12',
      endDate: '2026-11-12',
    });
    await org.update(workItems, item.id, { notes: 'Pair with Yasir', estimateDays: 3 });
    ado.store.update(
      98324,
      { 'System.Title': 'Travel certificate (v2)', 'Microsoft.VSTS.Scheduling.OriginalEstimate': 24 },
      at(1),
    );
    await sync(a, 5);
    expect(await itemByExternalId(a, '98324')).toMatchObject({
      title: 'Travel certificate (v2)',
      notes: 'Pair with Yasir',
      estimateDays: 3,
      remainingDays: 3,
    });
    const [allocation] = await org.select(allocations, eq(allocations.workItemId, item.id));
    expect(allocation).toMatchObject({ pinnedPct: 50, startDate: '2026-11-12', endDate: '2026-11-12' });
  });

  it('flags a Task that left the area path at the next reconcile, and unflags it when it is back', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    ado.store.update(87628, { 'System.AreaPath': `${ADO_MOCK_PROJECT}\\Backend` }, at(1));
    expect(await sync(a, 5)).toMatchObject({ reconciled: false, markedMissing: 0 });
    expect((await itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(false);
    expect(await sync(a, 30)).toMatchObject({ status: 'ok', reconciled: true, markedMissing: 1 });
    expect((await itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(true);
    expect((await runs(a)).find((r) => r.markedMissing === 1)).toBeDefined();
    ado.store.update(87628, { 'System.AreaPath': ADO_MOCK_AREA_PATH }, at(31));
    await sync(a, 35);
    expect((await itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(false);
    expect((await syncedItems(a)).length).toBe(NOVEMBER_TASKS.length);
  });

  it('stops the connection on ado-unauthorized, and skips the next run', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    ado.setScenario('ado-unauthorized');
    expect(await sync(a, 5)).toMatchObject({ status: 'failed', errorCode: 'UNAUTHORIZED' });
    expect(await connection(a)).toMatchObject({
      status: 'stopped',
      lastErrorCode: 'UNAUTHORIZED',
      lastSuccessAt: at(0),
    });
    expect((await runs(a)).filter((r) => r.outcome === 'failed')).toMatchObject([
      { errorCode: 'UNAUTHORIZED' },
    ]);
    ado.requests.length = 0;
    expect(await sync(a, 10)).toEqual({ status: 'skipped', reason: 'stopped' });
    expect(ado.requests).toHaveLength(0);
    expect(await runs(a)).toHaveLength(2);
  });

  it('records a passing failure (rate limit, outage) and leaves the connection connected', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    const busy = (config: Parameters<typeof createAzureDevOpsClient>[0]) => ({
      ...createAzureDevOpsClient(config),
      queryTaskIds: () => Promise.reject(new AdoError('RATE_LIMITED', 'Azure DevOps answered 429', 429)),
    });
    expect(await sync(a, 5, { createClient: busy })).toMatchObject({
      status: 'failed',
      errorCode: 'RATE_LIMITED',
    });
    expect(await connection(a)).toMatchObject({
      status: 'connected',
      lastErrorCode: 'RATE_LIMITED',
      lastSuccessAt: at(0),
    });
    expect(await sync(a, 10)).toMatchObject({ status: 'ok' });
    expect(await connection(a)).toMatchObject({ lastErrorCode: null, lastSuccessAt: at(10) });
  });

  it('records an unexpected failure as UNEXPECTED without its message', async () => {
    const a = await connectedTeam();
    const { log, lines } = spyLogger();
    const broken = () => {
      throw new Error(`secret detail ${TOKEN}`);
    };
    expect(await sync(a, 0, { createClient: broken, log })).toMatchObject({
      status: 'failed',
      errorCode: 'UNEXPECTED',
    });
    expect(lines.join('')).not.toContain(TOKEN);
    expect(await connection(a)).toMatchObject({ status: 'connected', lastSuccessAt: null });
  });

  it('runs only one of two concurrent runs', async () => {
    const a = await connectedTeam();
    let entered: () => void = () => undefined;
    let release: () => void = () => undefined;
    const reached = new Promise<void>((resolve) => (entered = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    ado.server.use(
      http.post(
        'https://dev.azure.com/:organization/:project/_apis/wit/wiql',
        async () => {
          entered();
          await gate;
        },
        { once: true },
      ),
    );
    const first = sync(a, 0);
    await reached;
    expect(await sync(a, 0)).toEqual({ status: 'skipped', reason: 'running' });
    release();
    expect(await first).toMatchObject({ status: 'ok' });
    expect(await runs(a)).toHaveLength(1);
  });

  it('treats an unfinished run as the lock only for SYNC_LOCK_MINUTES', async () => {
    const a = await connectedTeam();
    const conn = await connection(a);
    const org = scoped(a.orgId, db);
    await org.insert(syncRuns, [
      { connectionId: conn.id, startedAt: at(-3), trigger: 'schedule', outcome: 'failed' },
    ]);
    expect(await sync(a, 0)).toEqual({ status: 'skipped', reason: 'running' });
    expect(await sync(a, 2)).toMatchObject({ status: 'ok' });
  });

  it('skips a team without a connection, and a stopped or expired connection', async () => {
    const a = await connectedTeam();
    const org = scoped(a.orgId, db);
    const conn = await connection(a);
    await org.update(integrationConnections, conn.id, { tokenExpiresOn: '2026-11-09' });
    expect(await sync(a, 0)).toEqual({ status: 'skipped', reason: 'stopped' });
    await org.remove(integrationConnections, conn.id);
    expect(await sync(a, 0)).toEqual({ status: 'skipped', reason: 'no_connection' });
  });

  it('records skipped allocations as a partial run and uses iteration dates for undated Tasks', async () => {
    const a = await connectedTeam();
    ado.store.update(
      83869,
      {
        'System.AssignedTo': { displayName: 'Meera', uniqueName: 'meera@example.com' },
        'Microsoft.VSTS.Scheduling.StartDate': null,
        'Microsoft.VSTS.Scheduling.FinishDate': null,
        'System.Parent': 100803,
      },
      at(-10),
    );
    const result = await sync(a, 0);
    expect(result).toMatchObject({ status: 'partial', problems: 1, skipped: 1 });
    expect(await itemByExternalId(a, '83869')).toMatchObject({
      startDate: '2026-11-16',
      endDate: '2026-11-27',
      parentTitle: 'Enhancements for provider policy guidelines',
    });
    expect(await runs(a)).toMatchObject([{ outcome: 'partial', skipped: 1 }]);
  });
});

describe('isReconcileDue', () => {
  it('is due on the first run and on the first run of each hour', () => {
    expect(isReconcileDue(null, at(0))).toBe(true);
    expect(isReconcileDue(at(0), at(25))).toBe(false);
    expect(isReconcileDue(at(25), at(30))).toBe(true);
  });
});

describe('the read-only rule for synced items', () => {
  const MESSAGE = 'This comes from Azure DevOps. Change it there; it updates here within 5 minutes.';

  it('refuses changes to a synced item’s title, dates, state or assignee', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    const item = await itemByExternalId(a, '98324');
    const owned = { ok: false, code: 'OWNED_BY_AZURE_DEVOPS', message: MESSAGE };
    expect(await updateWorkItem({ id: item.id, start: '2026-11-16', end: '2026-11-17' })).toEqual(owned);
    expect(await updateWorkItem({ id: item.id, title: 'Renamed' })).toEqual(owned);
    expect(await updateWorkItem({ id: item.id, stateCategory: 'done' })).toEqual(owned);
    expect(
      await setAllocation({ workItemId: item.id, personId: a.person('Yasir'), pinnedPct: null }),
    ).toEqual(owned);
    const [allocation] = await scoped(a.orgId, db).select(allocations, eq(allocations.workItemId, item.id));
    expect(await removeAllocation({ id: allocation!.id })).toEqual(owned);
    expect(await itemByExternalId(a, '98324')).toMatchObject({ startDate: '2026-11-12', title: item.title });
  });

  it('still lets the lead change the estimate, notes and pinned %, and resend unchanged owned values', async () => {
    const a = await connectedTeam();
    await sync(a, 0);
    const item = await itemByExternalId(a, '98324');
    const result = await updateWorkItem({
      id: item.id,
      title: item.title,
      start: item.startDate,
      end: item.endDate,
      stateCategory: item.stateCategory,
      notes: 'Waiting on QA',
      estimateDays: 2,
    });
    expect(result).toEqual({ ok: true, data: { id: item.id } });
    expect(
      await setAllocation({ workItemId: item.id, personId: a.person('Aditiya'), pinnedPct: 50 }),
    ).toMatchObject({
      ok: true,
    });
    const [allocation] = await scoped(a.orgId, db).select(
      allocations,
      and(eq(allocations.workItemId, item.id), eq(allocations.personId, a.person('Aditiya'))),
    );
    expect(allocation?.pinnedPct).toBe(50);
  });
});
