import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '@/db/client';
import { findFirstTeam, resolveTeam } from '@/db/load-input';
import { ensureOrganisation } from '@/db/organisations';
import { stateMappings, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { createFirstTeam } from '@/features/onboarding';
import { DEFAULT_STATE_MAP } from '@/lib/domain';

import { createTestDb, type TestDb } from '../db/test-db';

const current = vi.hoisted(() => ({ orgId: '', db: undefined as unknown }));

vi.mock('@/server/auth', () => ({
  requireOrg: async () => ({ clerkUserId: 'user_lead', orgId: current.orgId }),
}));
vi.mock('@/db/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/db/client')>()),
  getDb: () => current.db,
}));

let testDb: TestDb;
let db: Database;
let orgA: string;
let orgB: string;

const as = (orgId: string) => {
  current.orgId = orgId;
};

const VALID_INPUT = {
  name: 'Frontend',
  timezone: 'Asia/Kolkata',
  workingWeekdays: [1, 2, 3, 4, 5],
  hoursPerDay: 8,
  skills: ['React', 'TypeScript'],
};

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  current.db = db;
  orgA = await ensureOrganisation(db, 'org_alpha', 'Alpha');
  orgB = await ensureOrganisation(db, 'org_beta', 'Beta');
});

beforeEach(async () => {
  await db.delete(stateMappings);
  await db.delete(teams);
  as(orgA);
});

afterAll(async () => {
  await testDb.close();
});

describe('createFirstTeam', () => {
  it('creates the team and seeds default Azure DevOps state mappings', async () => {
    const result = await createFirstTeam({
      name: '  Frontend  ',
      timezone: 'America/New_York',
      workingWeekdays: [1, 2, 3, 4],
      hoursPerDay: 7.5,
      skills: [' React ', 'TypeScript'],
    });

    expect(result).toEqual({ ok: true, data: { id: expect.any(String), created: true } });

    const teamRows = await scoped(orgA, db).select(teams);
    expect(teamRows).toHaveLength(1);
    expect(teamRows[0]).toMatchObject({
      name: 'Frontend',
      timezone: 'America/New_York',
      workingWeekdays: [1, 2, 3, 4],
      hoursPerDay: 7.5,
      skills: ['React', 'TypeScript'],
    });

    const mappingRows = await scoped(orgA, db).select(stateMappings);
    expect(mappingRows).toHaveLength(Object.keys(DEFAULT_STATE_MAP).length);
    expect(Object.fromEntries(mappingRows.map((m) => [m.rawState, m.category]))).toEqual(DEFAULT_STATE_MAP);
  });

  it('defaults skills to an empty array when omitted', async () => {
    const result = await createFirstTeam({
      name: 'Platform',
      timezone: 'UTC',
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
    });

    expect(result).toEqual({ ok: true, data: { id: expect.any(String), created: true } });
    const [team] = await scoped(orgA, db).select(teams);
    expect(team?.skills).toEqual([]);
  });

  it('is idempotent when a team already exists and preserves existing state mappings', async () => {
    const first = await createFirstTeam(VALID_INPUT);
    expect(first).toEqual({ ok: true, data: { id: expect.any(String), created: true } });
    if (!first.ok) throw new Error('Expected first call to succeed');

    const second = await createFirstTeam({
      name: 'Duplicate Team',
      timezone: 'UTC',
      workingWeekdays: [1, 2, 3],
      hoursPerDay: 6,
      skills: ['Go'],
    });

    expect(second).toEqual({ ok: true, data: { id: first.data.id, created: false } });
    const teamRows = await scoped(orgA, db).select(teams);
    expect(teamRows).toHaveLength(1);
    expect(teamRows[0]?.name).toBe('Frontend');
    expect(await scoped(orgA, db).select(stateMappings)).toHaveLength(Object.keys(DEFAULT_STATE_MAP).length);
  });

  it('does not overwrite pre-existing state mappings for the organisation', async () => {
    await scoped(orgA, db).insert(stateMappings, [{ rawState: 'In Review', category: 'in_progress' }]);

    const result = await createFirstTeam(VALID_INPUT);
    expect(result).toMatchObject({ ok: true, data: { created: true } });

    const mappings = await scoped(orgA, db).select(stateMappings);
    expect(mappings).toHaveLength(1);
    expect(mappings[0]).toMatchObject({ rawState: 'In Review', category: 'in_progress' });
  });

  it('isolates organisations so org B cannot block or collide with org A', async () => {
    as(orgB);
    const createdB = await createFirstTeam({ ...VALID_INPUT, name: 'Backend' });
    expect(createdB).toMatchObject({ ok: true, data: { created: true } });

    expect(await findFirstTeam(db, orgA)).toBeUndefined();
    await expect(resolveTeam(db, orgA)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    as(orgA);
    const createdA = await createFirstTeam({ ...VALID_INPUT, name: 'Frontend' });
    expect(createdA).toMatchObject({ ok: true, data: { created: true } });

    const firstA = await findFirstTeam(db, orgA);
    const firstB = await findFirstTeam(db, orgB);
    expect(firstA?.name).toBe('Frontend');
    expect(firstB?.name).toBe('Backend');
    expect(firstA?.id).not.toBe(firstB?.id);
    expect(await scoped(orgA, db).select(teams)).toHaveLength(1);
    expect(await scoped(orgB, db).select(teams)).toHaveLength(1);
  });

  it('findFirstTeam and resolveTeam pick the oldest team when multiple teams exist', async () => {
    const [newer] = await db
      .insert(teams)
      .values({ organisationId: orgA, name: 'Newer', createdAt: new Date('2026-02-01T00:00:00.000Z') })
      .returning();
    const [older] = await db
      .insert(teams)
      .values({ organisationId: orgA, name: 'Older', createdAt: new Date('2026-01-01T00:00:00.000Z') })
      .returning();
    expect(newer).toBeDefined();
    expect(older).toBeDefined();

    expect(await findFirstTeam(db, orgA)).toMatchObject({ id: older!.id, name: 'Older' });
    expect(await resolveTeam(db, orgA)).toMatchObject({ id: older!.id, name: 'Older' });
  });

  it.each([
    { label: 'blank name', patch: { name: '   ' } },
    { label: 'name over 80 chars', patch: { name: 'a'.repeat(81) } },
    { label: 'invalid timezone', patch: { timezone: 'Mars/Olympus' } },
    { label: 'empty working weekdays', patch: { workingWeekdays: [] } },
    { label: 'duplicate working weekdays', patch: { workingWeekdays: [1, 1] } },
    { label: 'weekday out of range', patch: { workingWeekdays: [7] } },
    { label: 'non-positive hours per day', patch: { hoursPerDay: 0 } },
    { label: 'hours per day over 24', patch: { hoursPerDay: 24.5 } },
  ])('rejects $label with INVALID_INPUT and writes nothing', async ({ patch }) => {
    const result = await createFirstTeam({ ...VALID_INPUT, ...patch });
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(await scoped(orgA, db).select(teams)).toHaveLength(0);
    expect(await scoped(orgA, db).select(stateMappings)).toHaveLength(0);
  });
});
