/** DB + cross-org tests for atomic `saveWorkItemDetails` and `WorkItemsView.isConnected`. */
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as workItemsGET } from '@/app/api/v1/work-items/route';
import { allocations, integrationConnections, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import {
  createWorkItem,
  saveWorkItemDetails,
  setAllocation,
  workItemsViewSchema,
} from '@/features/work-items';

import { getRequest, harness } from '../../db/app-harness';
import { type SeededOrg, seedOrg } from '../../db/org-fixture';
import { createTestDb, type TestDb } from '../../db/test-db';

vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));
vi.mock('@/env', () => ({ env: { APP_TODAY: '2026-11-10' } }));

let testDb: TestDb;
let a: SeededOrg;
let b: SeededOrg;

const as = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  a = await seedOrg(testDb.db, 'wi_alpha');
  b = await seedOrg(testDb.db, 'wi_beta');
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(() => as(a));

describe('saveWorkItemDetails', () => {
  it('saves item fields and multiple allocation shares atomically', async () => {
    const created = await createWorkItem({ title: 'Atomic item', start: '2026-11-16', end: '2026-11-17' });
    if (!created.ok) throw new Error(created.message);
    const id = created.data.id;
    await setAllocation({ workItemId: id, personId: a.person('Aditiya'), pinnedPct: null });
    await setAllocation({ workItemId: id, personId: a.person('Yasir'), pinnedPct: null });

    const saved = await saveWorkItemDetails({
      id,
      start: '2026-11-18',
      end: '2026-11-19',
      estimateDays: 3,
      notes: 'Atomic note',
      allocations: [
        { personId: a.person('Aditiya'), pinnedPct: 50 },
        { personId: a.person('Yasir'), pinnedPct: 25 },
      ],
    });
    expect(saved).toEqual({ ok: true, data: { id } });

    const org = scoped(a.orgId, testDb.db);
    const [row] = await org.select(workItems, eq(workItems.id, id));
    expect(row).toMatchObject({
      startDate: '2026-11-18',
      endDate: '2026-11-19',
      estimateDays: 3,
      notes: 'Atomic note',
    });
    const allocRows = await org.select(allocations, eq(allocations.workItemId, id));
    expect(allocRows.find((r) => r.personId === a.person('Aditiya'))?.pinnedPct).toBe(50);
    expect(allocRows.find((r) => r.personId === a.person('Yasir'))?.pinnedPct).toBe(25);
  });

  it('rolls back the entire transaction when a later allocation fails', async () => {
    const id = a.item('Referral');
    await setAllocation({ workItemId: id, personId: a.person('Aditiya'), pinnedPct: 10 });
    const [beforeItem] = await scoped(a.orgId, testDb.db).select(workItems, eq(workItems.id, id));

    const result = await saveWorkItemDetails({
      id,
      estimateDays: 99,
      notes: 'Should roll back',
      allocations: [
        { personId: a.person('Aditiya'), pinnedPct: 75 },
        { personId: b.person('Yasir'), pinnedPct: 50 },
      ],
    });
    expect(result).toMatchObject({ ok: false, code: 'NOT_FOUND' });

    const [afterItem] = await scoped(a.orgId, testDb.db).select(workItems, eq(workItems.id, id));
    expect(afterItem?.estimateDays).toBe(beforeItem?.estimateDays ?? null);
    expect(afterItem?.notes).toBe(beforeItem?.notes ?? null);
    const [alloc] = await scoped(a.orgId, testDb.db).select(
      allocations,
      and(eq(allocations.workItemId, id), eq(allocations.personId, a.person('Aditiya'))),
    );
    expect(alloc?.pinnedPct).toBe(10);
  });

  it('updates estimate, notes and existing share on an Azure DevOps item, and rejects date edits', async () => {
    const id = a.item('98324');
    const [item] = await scoped(a.orgId, testDb.db).select(workItems, eq(workItems.id, id));
    expect(
      await saveWorkItemDetails({
        id,
        estimateDays: 4,
        notes: 'ADO atomic note',
        allocations: [{ personId: a.person('Aditiya'), pinnedPct: 60 }],
      }),
    ).toEqual({ ok: true, data: { id } });

    const rejected = await saveWorkItemDetails({
      id,
      start: '2026-11-25',
      end: item?.endDate ?? '2026-11-26',
      allocations: [{ personId: a.person('Aditiya'), pinnedPct: 80 }],
    });
    expect(rejected).toMatchObject({ ok: false, code: 'OWNED_BY_AZURE_DEVOPS' });
  });

  it('blocks cross-organisation writes to items or people', async () => {
    as(b);
    expect(
      await saveWorkItemDetails({
        id: a.item('Referral'),
        notes: 'Intruder',
        allocations: [{ personId: b.person('Aditiya'), pinnedPct: 50 }],
      }),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });

    expect(
      await saveWorkItemDetails({
        id: b.item('Referral'),
        notes: 'Should rollback',
        allocations: [{ personId: a.person('Aditiya'), pinnedPct: 50 }],
      }),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });
});

describe('GET /api/v1/work-items isConnected', () => {
  it('returns isConnected false until an Azure DevOps connection exists for the team', async () => {
    const before = workItemsViewSchema.parse(await (await workItemsGET(getRequest('work-items'))).json());
    expect(before.isConnected).toBe(false);

    const org = scoped(a.orgId, testDb.db);
    const [conn] = await org.insert(integrationConnections, [
      {
        teamId: a.teamId,
        organizationUrl: 'https://dev.azure.com/example',
        tokenCiphertext: 'x',
        tokenIv: 'x',
        tokenTag: 'x',
        tokenLast4: 'abcd',
        tokenExpiresOn: '2027-01-01',
      },
    ]);
    const after = workItemsViewSchema.parse(await (await workItemsGET(getRequest('work-items'))).json());
    expect(after.isConnected).toBe(true);
    if (conn) await org.remove(integrationConnections, conn.id);
  });
});
