/** Task 10: `pnpm db:seed` writes the November fixture and `loadEngineInput` reads it back unchanged. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import { loadEngineInput, loadTeamData, resolveTeam } from '@/db/load-input';
import { ensureOrganisation } from '@/db/organisations';
import { organisations, stateMappings, userSettings } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { SEED, seedNovember } from '@/db/seed';
import type { EngineInput } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';
import { createTestDb, type TestDb } from './test-db';

let testDb: TestDb;
let db: Database;
let orgId: string;
let teamId: string;

const byText =
  <T>(key: (x: T) => string) =>
  (a: T, b: T) =>
    key(a).localeCompare(key(b));

/** The input with every id replaced by a name or title, in a stable order: "deep-equal ignoring ids". */
function withoutIds(input: EngineInput) {
  const person = new Map(input.people.map((p) => [p.id, p.name]));
  const item = new Map(input.workItems.map((w) => [w.id, w.title]));
  return {
    today: input.today,
    calendar: input.calendar,
    people: input.people.map(({ id: _id, ...p }) => p).sort(byText((p) => p.name)),
    leaves: input.leaves
      .map(({ id: _id, personId, ...l }) => ({ ...l, person: person.get(personId) }))
      .sort(byText((l) => `${l.person}${l.from}`)),
    workItems: input.workItems.map(({ id: _id, ...w }) => w).sort(byText((w) => w.title)),
    allocations: input.allocations
      .map(({ id: _id, personId, workItemId, ...a }) => ({
        ...a,
        person: person.get(personId),
        item: item.get(workItemId),
      }))
      .sort(byText((a) => `${a.item}${a.person}`)),
  };
}

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  ({ orgId, teamId } = await seedNovember(db));
});

afterAll(async () => {
  await testDb.close();
});

describe('seedNovember', () => {
  it('writes the organisation, team, lead and default state mappings', async () => {
    const [org] = await db.select().from(organisations);
    expect(org).toMatchObject({ name: 'Vidal International', clerkOrgId: SEED.clerkOrgId });
    expect(await resolveTeam(db, orgId)).toMatchObject({ id: teamId, name: 'Frontend' });
    expect(await scoped(orgId, db).select(userSettings)).toMatchObject([{ clerkUserId: SEED.clerkUserId }]);
    expect(await scoped(orgId, db).select(stateMappings)).toHaveLength(5);
  });

  it('is safe to run twice', async () => {
    expect(await seedNovember(db)).toEqual({ orgId, teamId, created: false });
  });
});

describe('loadEngineInput', () => {
  it('after seeding, deep-equals nov2026 ignoring ids', async () => {
    const input = await loadEngineInput({ db, orgId, teamId, today: '2026-11-10' });
    expect(withoutIds(input)).toEqual(withoutIds(nov2026));
  });

  it('uses the today it is given', async () => {
    const input = await loadEngineInput({ db, orgId, teamId, today: '2026-11-20' });
    expect(input.today).toBe('2026-11-20');
  });

  it('carries the screen-only fields: Azure DevOps items with links, the manual item without', async () => {
    const data = await loadTeamData({ db, orgId, teamId, today: '2026-11-10' });
    const meta = (title: string) => {
      const id = data.input.workItems.find((w) => w.title === title)?.id ?? '';
      return data.workItems.get(id);
    };
    expect(meta('New travel certificate in MVHI receipt')).toMatchObject({
      source: 'azure_devops',
      externalId: '98324',
      url: `${SEED.adoWorkItemUrl}98324`,
      rawState: 'New',
    });
    expect(meta('Referral')).toMatchObject({ source: 'manual', externalId: null, url: null });
    expect([...data.people.values()][0]).toMatchObject({ role: 'React developer', skills: ['React'] });
    expect(data.team).toEqual({ id: teamId, name: 'Frontend', timezone: 'Asia/Kolkata' });
  });

  it('reads nothing of another organisation and refuses its team', async () => {
    const otherOrg = await ensureOrganisation(db, 'org_other', 'Other');
    await expect(resolveTeam(db, otherOrg)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(resolveTeam(db, otherOrg, teamId)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
