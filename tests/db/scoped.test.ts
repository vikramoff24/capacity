import { desc, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import { ensureOrganisation, findOrganisationId } from '@/db/organisations';
import { leaves, organisations, people, teams, workItems } from '@/db/schema';
import { excluded, scoped } from '@/db/scoped';

import { createTestDb, type TestDb } from './test-db';

let testDb: TestDb;
let db: Database;
let orgA: string;
let orgB: string;
let personA: string;
let personB: string;
let teamA: string;

async function seedOrg(clerkOrgId: string, name: string) {
  const orgId = await ensureOrganisation(db, clerkOrgId, name);
  const org = scoped(orgId, db);
  const [team] = await org.insert(teams, [{ name: `${name} team` }]);
  const [person] = await org.insert(people, [{ teamId: team!.id, name: `${name} person` }]);
  return { orgId, teamId: team!.id, personId: person!.id };
}

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  const a = await seedOrg('org_a', 'Alpha');
  const b = await seedOrg('org_b', 'Beta');
  orgA = a.orgId;
  orgB = b.orgId;
  teamA = a.teamId;
  personA = a.personId;
  personB = b.personId;
});

afterAll(async () => {
  await testDb.close();
});

describe('ensureOrganisation', () => {
  it('returns the same id for the same Clerk organisation', async () => {
    await expect(ensureOrganisation(db, 'org_a', 'Renamed')).resolves.toBe(orgA);
    const rows = await db.select().from(organisations).where(eq(organisations.clerkOrgId, 'org_a'));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('Alpha');
  });

  it('is safe under concurrent calls', async () => {
    const ids = await Promise.all([1, 2, 3].map(() => ensureOrganisation(db, 'org_c', 'Gamma')));
    expect(new Set(ids).size).toBe(1);
  });

  it('finds an existing organisation and returns undefined for an unknown one', async () => {
    await expect(findOrganisationId(db, 'org_b')).resolves.toBe(orgB);
    await expect(findOrganisationId(db, 'org_missing')).resolves.toBeUndefined();
  });
});

describe('scoped', () => {
  it("selects only the organisation's rows", async () => {
    const rows = await scoped(orgA, db).select(people);
    expect(rows.map((row) => row.id)).toEqual([personA]);
  });

  it('applies extra filters on top of the organisation filter', async () => {
    await expect(scoped(orgA, db).select(people, eq(people.id, personB))).resolves.toEqual([]);
    const rows = await scoped(orgA, db).select(people, eq(people.teamId, teamA));
    expect(rows).toHaveLength(1);
  });

  it('selects the latest rows of the organisation only, ordered and limited', async () => {
    const org = scoped(orgA, db);
    await org.insert(people, [
      { teamId: teamA, name: 'Zed' },
      { teamId: teamA, name: 'Amy' },
    ]);
    const rows = await org.selectLatest(people, { orderBy: desc(people.name), limit: 2 });
    expect(rows.map((r) => r.name)).toEqual(['Zed', 'Amy']);
    const filtered = await org.selectLatest(people, {
      where: eq(people.name, 'Amy'),
      orderBy: desc(people.name),
      limit: 5,
    });
    expect(filtered.map((r) => r.name)).toEqual(['Amy']);
    await expect(
      scoped(orgB, db).selectLatest(people, { orderBy: desc(people.name), limit: 5 }),
    ).resolves.toHaveLength(1);
    await org.removeWhere(people, inArray(people.name, ['Zed', 'Amy']));
  });

  it("does not update another organisation's row", async () => {
    const updated = await scoped(orgA, db).update(people, personB, { name: 'Hijacked' });
    expect(updated).toEqual([]);
    const [b] = await scoped(orgB, db).select(people);
    expect(b?.name).toBe('Beta person');
  });

  it('updates its own row and refreshes updated_at', async () => {
    const [before] = await scoped(orgA, db).select(people);
    const updated = await scoped(orgA, db).update(people, personA, { role: 'Developer' });
    expect(updated).toHaveLength(1);
    expect(updated[0]?.role).toBe('Developer');
    expect(updated[0]!.updatedAt.getTime()).toBeGreaterThanOrEqual(before!.updatedAt.getTime());
  });

  it('cannot move a row to another organisation through update', async () => {
    const patch = { name: 'Moved', organisationId: orgB } as { name: string };
    const [row] = await scoped(orgA, db).update(people, personA, patch);
    expect(row?.organisationId).toBe(orgA);
  });

  it("sets organisation_id itself on insert, ignoring the caller's value", async () => {
    const row = { teamId: teamA, name: 'Sneaky', organisationId: orgB } as { teamId: string; name: string };
    const [inserted] = await scoped(orgA, db).insert(people, [row]);
    expect(inserted?.organisationId).toBe(orgA);
  });

  it('returns no rows for an empty insert', async () => {
    await expect(scoped(orgA, db).insert(people, [])).resolves.toEqual([]);
  });

  it("does not remove another organisation's row", async () => {
    await expect(scoped(orgA, db).remove(leaves, personB)).resolves.toBe(0);
    const [leave] = await scoped(orgB, db).insert(leaves, [
      { personId: personB, fromDate: '2026-11-10', toDate: '2026-11-11', type: 'Annual', status: 'approved' },
    ]);
    await expect(scoped(orgA, db).remove(leaves, leave!.id)).resolves.toBe(0);
    await expect(scoped(orgB, db).remove(leaves, leave!.id)).resolves.toBe(1);
  });

  it('upserts its own rows and never updates a conflicting row of another organisation', async () => {
    const [own] = await scoped(orgA, db).upsert(people, {
      rows: [{ teamId: teamA, name: 'Upserted' }],
      target: [people.id],
      set: { name: excluded(people.name) },
    });
    const [updated] = await scoped(orgA, db).upsert(people, {
      rows: [{ id: own!.id, teamId: teamA, name: 'Upserted again' }],
      target: [people.id],
      set: { name: excluded(people.name) },
    });
    expect(updated).toMatchObject({ id: own!.id, name: 'Upserted again', organisationId: orgA });
    const hijack = await scoped(orgA, db).upsert(people, {
      rows: [{ id: personB, teamId: teamA, name: 'Hijacked' }],
      target: [people.id],
      set: { name: excluded(people.name) },
    });
    expect(hijack).toEqual([]);
    expect((await scoped(orgB, db).select(people))[0]?.name).toBe('Beta person');
    await expect(
      scoped(orgA, db).upsert(people, { rows: [], target: [people.id], set: {} }),
    ).resolves.toEqual([]);
  });

  it('updates and removes by condition only within the organisation', async () => {
    const all = eq(people.isActive, true);
    const updated = await scoped(orgA, db).updateWhere(people, all, { skills: ['x'] });
    expect(updated.every((p) => p.organisationId === orgA)).toBe(true);
    expect((await scoped(orgB, db).select(people))[0]?.skills).toEqual([]);
    await expect(scoped(orgA, db).removeWhere(leaves, undefined)).resolves.toBe(0);
  });

  it('rejects an organisation id that is not a uuid', () => {
    expect(() => scoped('org_a', db)).toThrow();
  });
});

describe('constraints', () => {
  const item = {
    teamId: '',
    title: 'Build',
    type: 'Task',
    rawState: 'New',
    stateCategory: 'not_started',
  } as const;

  it('rejects a work item that ends before it starts', async () => {
    await expect(
      scoped(orgA, db).insert(workItems, [
        { ...item, teamId: teamA, startDate: '2026-11-12', endDate: '2026-11-10' },
      ]),
    ).rejects.toThrow();
  });

  it('accepts a work item without dates (backlog)', async () => {
    const [row] = await scoped(orgA, db).insert(workItems, [{ ...item, teamId: teamA }]);
    expect(row?.source).toBe('manual');
    expect(row?.isMissingFromLastImport).toBe(false);
  });

  it('rejects leave that ends before it starts', async () => {
    await expect(
      scoped(orgA, db).insert(leaves, [
        { personId: personA, fromDate: '2026-11-12', toDate: '2026-11-10', type: 'Sick', status: 'pending' },
      ]),
    ).rejects.toThrow();
  });

  it('rejects a capacity outside 0-100%', async () => {
    await expect(
      scoped(orgA, db).insert(people, [{ teamId: teamA, name: 'Over', capacityPct: 101 }]),
    ).rejects.toThrow();
  });

  it('deleting an organisation deletes all its rows', async () => {
    const seeded = await seedOrg('org_doomed', 'Doomed');
    await scoped(seeded.orgId, db).insert(leaves, [
      {
        personId: seeded.personId,
        fromDate: '2026-11-10',
        toDate: '2026-11-10',
        type: 'Annual',
        status: 'approved',
      },
    ]);
    await db.delete(organisations).where(eq(organisations.id, seeded.orgId));
    await expect(db.select().from(people).where(eq(people.organisationId, seeded.orgId))).resolves.toEqual(
      [],
    );
  });
});
