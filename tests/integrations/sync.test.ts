/** The polling sync against PGlite and the simulated Azure DevOps (MSW): what a run writes. */
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { allocations, people, stateMappings, workItems } from '@/db/schema';
import { isReconcileDue } from '@/integrations/azure-devops/sync';
import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { adoDate, adoIdentity } from '@/mocks/azure-devops/state';

import { at, NOVEMBER_TASKS, setupSyncFixture, spyLogger, TOKEN } from './sync-fixture';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));

const f = setupSyncFixture();

describe('runAzureDevOpsSync', () => {
  it('creates the 11 November Tasks on the first run, records work-item counts only, and logs one line without the token', async () => {
    const a = await f.connectedTeam();
    const { log, lines } = spyLogger();
    const result = await f.sync(a, 0, { log });
    expect(result).toMatchObject({
      status: 'ok',
      reconciled: true,
      created: NOVEMBER_TASKS.length,
      updated: 0,
      markedMissing: 0,
      problems: 0,
      problemDetails: [],
    });
    const items = await f.syncedItems(a);
    expect(items.map((w) => w.externalId).sort()).toEqual([...NOVEMBER_TASKS].sort());
    const item = await f.itemByExternalId(a, '98324');
    expect(item).toMatchObject({
      title: 'New travel certificate in MVHI receipt',
      startDate: '2026-11-12',
      endDate: '2026-11-13',
      rawState: 'New',
      stateCategory: 'not_started',
      url: 'https://dev.azure.com/mock-org/Vidal%20International/_workitems/edit/98324',
    });
    const [allocation] = await f.org(a).select(allocations, eq(allocations.workItemId, item.id));
    expect(allocation?.personId).toBe(a.person('Aditiya'));
    expect(await f.runs(a)).toMatchObject([
      {
        trigger: 'schedule',
        outcome: 'ok',
        startedAt: at(0),
        created: NOVEMBER_TASKS.length,
        updated: 0,
        markedMissing: 0,
        errorCode: null,
      },
    ]);
    expect((await f.runs(a))[0]?.finishedAt).not.toBeNull();
    expect(await f.connection(a)).toMatchObject({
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
    expect(await f.overloadedOn(a, '2026-11-12', 'Aditiya')).toBe(true);
  });

  it('updates only the Task that changed in Azure DevOps', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    const before = new Map((await f.syncedItems(a)).map((w) => [w.externalId, w.updatedAt.getTime()]));
    f.ado.store.update(
      98324,
      {
        [DEFAULT_START_FIELD]: adoDate('2026-11-16'),
        [DEFAULT_END_FIELD]: adoDate('2026-11-17'),
      },
      at(1),
    );
    f.ado.requests.length = 0;
    expect(await f.sync(a, 5)).toMatchObject({ status: 'ok', reconciled: false, created: 0, updated: 1 });
    expect(await f.batchIds()).toEqual([[98324]]);
    expect(await f.itemByExternalId(a, '98324')).toMatchObject({
      startDate: '2026-11-16',
      endDate: '2026-11-17',
    });
    for (const w of await f.syncedItems(a)) {
      if (w.externalId !== '98324') expect(w.updatedAt.getTime()).toBe(before.get(w.externalId));
    }
    expect(await f.overloadedOn(a, '2026-11-12', 'Aditiya')).toBe(false);
  });

  it('queries changes since the last success less the overlap', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    f.ado.requests.length = 0;
    await f.sync(a, 5);
    const [wiql] = f.ado.requestsTo('/wiql');
    const { query } = (await wiql!.json()) as { query: string };
    expect(query).toContain("[System.ChangedDate] >= '2026-11-10T04:25:00.000Z'");
    expect(await f.batchIds()).toEqual([]);
  });

  it('never overwrites the lead’s pinned %, per-person dates, notes or estimate', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    const item = await f.itemByExternalId(a, '98324');
    const org = f.org(a);
    await org.updateWhere(allocations, eq(allocations.workItemId, item.id), {
      pinnedPct: 50,
      startDate: '2026-11-12',
      endDate: '2026-11-12',
    });
    await org.update(workItems, item.id, { notes: 'Pair with Yasir', estimateDays: 3 });
    f.ado.store.update(
      98324,
      { 'System.Title': 'Travel certificate (v2)', 'Microsoft.VSTS.Scheduling.OriginalEstimate': 24 },
      at(1),
    );
    await f.sync(a, 5);
    expect(await f.itemByExternalId(a, '98324')).toMatchObject({
      title: 'Travel certificate (v2)',
      notes: 'Pair with Yasir',
      estimateDays: 3,
      remainingDays: 3,
    });
    const [allocation] = await org.select(allocations, eq(allocations.workItemId, item.id));
    expect(allocation).toMatchObject({ pinnedPct: 50, startDate: '2026-11-12', endDate: '2026-11-12' });
  });

  it('flags a Task reassigned off the team (or cleared of dates) at reconcile, and unflags it when back', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    f.ado.store.update(87628, { 'System.AssignedTo': adoIdentity('Meera') }, at(1));
    expect(await f.sync(a, 5)).toMatchObject({ reconciled: false, markedMissing: 0 });
    expect((await f.itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(false);
    expect(await f.sync(a, 30)).toMatchObject({ status: 'ok', reconciled: true, markedMissing: 1 });
    expect((await f.itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(true);
    expect((await f.runs(a)).find((r) => r.markedMissing === 1)).toBeDefined();
    f.ado.store.update(87628, { 'System.AssignedTo': adoIdentity('Vishok') }, at(31));
    await f.sync(a, 35);
    expect((await f.itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(false);
    expect((await f.syncedItems(a)).length).toBe(NOVEMBER_TASKS.length);
  });

  it('syncs open undated Tasks to Backlog, pulls newly-added member history on manual sync, and marks bad dates partial with problem details', async () => {
    const a = await f.connectedTeam();
    f.ado.store.update(
      83869,
      {
        [DEFAULT_START_FIELD]: null,
        [DEFAULT_END_FIELD]: null,
        'System.Parent': 100803,
      },
      at(-10),
    );
    await f.sync(a, 0);
    expect(await f.itemByExternalId(a, '83869')).toMatchObject({
      startDate: null,
      endDate: null,
      stateCategory: 'not_started',
      isMissingFromLastImport: false,
    });

    f.ado.store.update(
      83869,
      {
        'System.AssignedTo': { displayName: 'Meera', uniqueName: 'meera@example.com' },
        [DEFAULT_START_FIELD]: adoDate('2026-11-16'),
        [DEFAULT_END_FIELD]: adoDate('2026-11-17'),
        'System.Parent': 100803,
      },
      at(-5),
    );
    await f.org(a).insert(people, [{ teamId: a.teamId, name: 'Meera', adoIdentity: 'meera@example.com' }]);
    const manual = await f.sync(a, 10, { trigger: 'manual' });
    expect(manual).toMatchObject({ status: 'ok', reconciled: true });
    expect(await f.itemByExternalId(a, '83869')).toMatchObject({
      startDate: '2026-11-16',
      endDate: '2026-11-17',
      parentTitle: 'Enhancements for provider policy guidelines',
    });

    const { log, lines } = spyLogger();
    f.ado.store.update(
      83869,
      { [DEFAULT_START_FIELD]: adoDate('2026-11-18'), [DEFAULT_END_FIELD]: adoDate('2026-11-16') },
      at(15),
    );
    expect(await f.sync(a, 20, { log })).toMatchObject({
      status: 'partial',
      problems: 1,
      skipped: 1,
      problemDetails: [{ itemId: 83869, code: 'bad_dates', skipped: true }],
    });
    expect(await f.runs(a)).toContainEqual(expect.objectContaining({ outcome: 'partial', skipped: 1 }));
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
      problemDetails: [{ itemId: 83869, code: 'bad_dates', skipped: true }],
    });
  });

  it('auto-adds unknown ADO states to state_mappings without overwriting existing org mappings and respects custom closed states', async () => {
    const a = await f.connectedTeam();
    const other = await f.connectedTeam();
    const otherBefore = await f.org(other).select(stateMappings);
    f.ado.store.update(
      98324,
      { [DEFAULT_START_FIELD]: null, [DEFAULT_END_FIELD]: null, 'System.State': 'Code Review' },
      at(-5),
    );
    f.ado.store.update(
      83869,
      { [DEFAULT_START_FIELD]: null, [DEFAULT_END_FIELD]: null, 'System.State': 'Deferred' },
      at(-5),
    );
    await f.org(a).insert(stateMappings, [{ rawState: 'Deferred', category: 'removed' }]);

    const result = await f.sync(a, 0);
    expect(result).toMatchObject({ status: 'ok' });
    expect(await f.itemByExternalId(a, '98324')).toMatchObject({
      rawState: 'Code Review',
      stateCategory: 'in_progress',
      startDate: null,
      endDate: null,
    });
    expect((await f.syncedItems(a)).map((w) => w.externalId)).not.toContain('83869');

    const ownMappings = await f.org(a).select(stateMappings);
    expect(ownMappings.find((m) => m.rawState === 'Code Review')).toMatchObject({ category: 'in_progress' });
    expect(ownMappings.find((m) => m.rawState === 'Deferred')).toMatchObject({ category: 'removed' });
    // Cross-org: other org has no Code Review or Deferred row injected.
    const otherAfter = await f.org(other).select(stateMappings);
    expect(otherAfter).toEqual(otherBefore);
    expect(otherAfter.map((m) => m.rawState)).not.toContain('Code Review');

    // Next sync uses the persisted mapping so Code Review no longer raises unknown_status.
    f.ado.store.update(98324, { 'System.Title': 'Code Review updated' }, at(5));
    const second = await f.sync(a, 10);
    expect(second).toMatchObject({
      status: 'ok',
      problemDetails: [expect.objectContaining({ code: 'no_dates' })],
    });
  });
});

describe('isReconcileDue', () => {
  it('is due on the first run and on the first run of each hour', () => {
    expect(isReconcileDue(null, at(0))).toBe(true);
    expect(isReconcileDue(at(0), at(25))).toBe(false);
    expect(isReconcileDue(at(25), at(30))).toBe(true);
  });
});
