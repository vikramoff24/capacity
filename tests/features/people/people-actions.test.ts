/** DB + cross-org tests for People deactivation/reactivation and view exclusion. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { people } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { buildPeopleView, updatePerson } from '@/features/people';
import { teamDataFromInput } from '@/lib/team-data';

import { harness } from '../../db/app-harness';
import { type SeededOrg, seedOrg } from '../../db/org-fixture';
import { createTestDb, type TestDb } from '../../db/test-db';
import { nov2026 } from '../../fixtures/nov-2026';

vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));

let testDb: TestDb;
let a: SeededOrg;
let b: SeededOrg;

const as = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  a = await seedOrg(testDb.db, 'ppl_alpha');
  b = await seedOrg(testDb.db, 'ppl_beta');
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(() => as(a));

describe('people deactivation & reactivation', () => {
  it('deactivates and reactivates a person within the organisation', async () => {
    const id = a.person('Yasir');
    expect(await updatePerson({ id, isActive: false })).toEqual({ ok: true, data: { id } });
    const [inactive] = await scoped(a.orgId, testDb.db).select(people, eq(people.id, id));
    expect(inactive?.isActive).toBe(false);

    expect(await updatePerson({ id, isActive: true })).toEqual({ ok: true, data: { id } });
    const [reactivated] = await scoped(a.orgId, testDb.db).select(people, eq(people.id, id));
    expect(reactivated?.isActive).toBe(true);
  });

  it('rejects cross-organisation deactivation/reactivation', async () => {
    const id = a.person('Aditiya');
    as(b);
    expect(await updatePerson({ id, isActive: false })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    const [row] = await scoped(a.orgId, testDb.db).select(people, eq(people.id, id));
    expect(row?.isActive).toBe(true);
  });

  it('marks inactive members in buildPeopleView without counting them in active load', () => {
    const data = teamDataFromInput(
      {
        ...nov2026,
        people: nov2026.people.map((p) => (p.id === 'aditiya' ? { ...p, active: false } : p)),
      },
      { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' },
    );
    const view = buildPeopleView(data);
    expect(view.counts.all).toBe(5);
    expect(view.people.find((p) => p.id === 'aditiya')).toMatchObject({
      isActive: false,
      status: 'inactive',
      thisWeek: 0,
    });
  });
});
