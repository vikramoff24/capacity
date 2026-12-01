/** The real `/api/cron/snapshot` route now loads data with `loadEngineInput` (Task 10) and writes rows. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/cron/snapshot/route';
import { dailySnapshots, people } from '@/db/schema';
import { scoped } from '@/db/scoped';

import { harness } from '../db/app-harness';
import { type SeededOrg, seedOrg } from '../db/org-fixture';
import { createTestDb, type TestDb } from '../db/test-db';

const SECRET = 'a-cron-secret-of-sixteen-plus';

vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));
vi.mock('@/env', () => ({ env: { CRON_SECRET: 'a-cron-secret-of-sixteen-plus', APP_TODAY: '2026-11-13' } }));

let testDb: TestDb;
let org: SeededOrg;

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  org = await seedOrg(testDb.db, 'cron');
});

afterAll(async () => {
  await testDb.close();
});

describe('POST /api/cron/snapshot', () => {
  it('snapshots yesterday from the database', async () => {
    const res = await POST(
      new Request('http://localhost/api/cron/snapshot', {
        method: 'POST',
        headers: { authorization: `Bearer ${SECRET}` },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ organisations: 1, teams: 1, rows: 6, failed: 0 });
    const [aditiya] = await scoped(org.orgId, testDb.db).select(people, eq(people.name, 'Aditiya'));
    const rows = await scoped(org.orgId, testDb.db).select(
      dailySnapshots,
      eq(dailySnapshots.personId, aditiya?.id ?? ''),
    );
    expect(rows).toMatchObject([{ date: '2026-11-12', load: 2, isOverloaded: true }]);
  });
});
