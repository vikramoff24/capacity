import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '@/db/client';
import { teams } from '@/db/schema';
import { scoped } from '@/db/scoped';

import { saveTeamSettings } from '../../../src/features/settings/actions/team-settings-actions';
import { harness } from '../../db/app-harness';
import { type SeededOrg, seedOrg } from '../../db/org-fixture';
import { createTestDb, type TestDb } from '../../db/test-db';

vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));

let testDb: TestDb;
let db: Database;
let orgA: SeededOrg;
let orgB: SeededOrg;

const as = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  harness.db = db;
  orgA = await seedOrg(db, 'alpha');
  orgB = await seedOrg(db, 'beta');
});

beforeEach(async () => {
  as(orgA);
  await scoped(orgA.orgId, db).update(teams, orgA.teamId, {
    name: 'Frontend',
    timezone: 'Asia/Kolkata',
    workingWeekdays: [1, 2, 3, 4, 5],
    hoursPerDay: 8,
    skills: ['React'],
  });
});

afterAll(async () => {
  await testDb.close();
});

describe('saveTeamSettings', () => {
  it('calls requireOrg, validates with Zod, updates team name and normalizes Asia/Calcutta timezone', async () => {
    const result = await saveTeamSettings({
      name: '  Platform Core  ',
      timezone: 'Asia/Calcutta',
      workingWeekdays: [1, 2, 3, 4],
      hoursPerDay: 7.5,
      skills: ['TypeScript', 'Node.js'],
    });

    expect(result).toEqual({ ok: true, data: { id: orgA.teamId } });

    const [updated] = await scoped(orgA.orgId, db).select(teams, eq(teams.id, orgA.teamId));
    expect(updated).toMatchObject({
      name: 'Platform Core',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [1, 2, 3, 4],
      hoursPerDay: 7.5,
      skills: ['TypeScript', 'Node.js'],
    });
  });

  it.each([
    { label: 'blank team name', patch: { name: '   ' } },
    { label: 'name over 80 characters', patch: { name: 'a'.repeat(81) } },
    { label: 'invalid timezone', patch: { timezone: 'Mars/Olympus' } },
    { label: 'empty working weekdays', patch: { workingWeekdays: [] } },
    { label: 'duplicate working weekdays', patch: { workingWeekdays: [1, 1] } },
    { label: 'hours above 24', patch: { hoursPerDay: 25 } },
  ])('rejects $label with INVALID_INPUT', async ({ patch }) => {
    const result = await saveTeamSettings({
      name: 'Frontend',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      skills: [],
      ...patch,
    });
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  });

  it('prevents cross-organisation access when org B passes org A teamId', async () => {
    const [before] = await scoped(orgA.orgId, db).select(teams, eq(teams.id, orgA.teamId));
    as(orgB);

    const result = await saveTeamSettings({
      teamId: orgA.teamId,
      name: 'Hijacked',
      timezone: 'UTC',
      workingWeekdays: [1],
      hoursPerDay: 4,
      skills: [],
    });

    expect(result).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    const [after] = await scoped(orgA.orgId, db).select(teams, eq(teams.id, orgA.teamId));
    expect(after?.name).toBe(before?.name);
    expect(after?.timezone).toBe(before?.timezone);
    expect(after?.workingWeekdays).toEqual(before?.workingWeekdays);
  });
});
