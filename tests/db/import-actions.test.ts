/** Task 10 import actions for an Azure DevOps CSV (Task 9 parser and commit) against PGlite. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { confirmImport, previewImport } from '@/features/imports';

import { harness } from './app-harness';
import { type SeededOrg, seedOrg } from './org-fixture';
import { createTestDb, type TestDb } from './test-db';

vi.mock('@/server/auth', async () => (await import('./app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('./app-harness')).mockClient(await orig()));

let testDb: TestDb;
let b: SeededOrg;

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  b = await seedOrg(testDb.db, 'csv');
  harness.session = { orgId: b.orgId, clerkUserId: b.clerkUserId };
});

afterAll(async () => {
  await testDb.close();
});

describe('Azure DevOps CSV import', () => {
  const HEADER =
    'ID,Work Item Type,Title,State,Assigned To,Start Date,Finish Date,Remaining Work,Original Estimate,Iteration Path,Parent';
  const ROW =
    '555001,Task,Export audit log,Active,Yasir <yasir@example.com>,2026-11-15T18:30:00Z,2026-11-17T18:30:00Z,16,24,FE\\S1,';
  const csv = () => new File([`${HEADER}\n${ROW}\n`], 'ado.csv');
  const upload = () => {
    const data = new FormData();
    data.set('kind', 'azure_devops_csv');
    data.set('file', csv());
    return data;
  };

  it('previews with the team timezone, hours per day and people, then commits idempotently', async () => {
    const preview = await previewImport(upload());
    if (!preview.ok) throw new Error(preview.message);
    expect(preview.data.preview.workItems).toMatchObject([
      { externalId: '555001', start: '2026-11-16', end: '2026-11-18', remainingDays: 2, estimateDays: 3 },
    ]);
    expect(preview.data.preview.allocations).toMatchObject([{ personKey: 'yasir' }]);

    const first = await confirmImport({ previewId: preview.data.previewId });
    expect(first).toMatchObject({ ok: true });
    const again = await previewImport(upload());
    if (!again.ok) throw new Error(again.message);
    expect(await confirmImport({ previewId: again.data.previewId })).toMatchObject({
      ok: true,
      data: { created: 0 },
    });
    const rows = await scoped(b.orgId, testDb.db).select(workItems, eq(workItems.externalId, '555001'));
    expect(rows).toHaveLength(1);
  });
});
