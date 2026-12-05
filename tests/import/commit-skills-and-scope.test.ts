/** Import commit tests for Excel skill preservation (#8) and CSV vs live ADO missing-scope isolation (#4). */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import { ensureOrganisation } from '@/db/organisations';
import { people, teams, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { commitImport } from '@/import/commit';
import type { ImportPreview, NewWorkItem } from '@/import/types';

import { createTestDb, type TestDb } from '../db/test-db';

let testDb: TestDb;
let db: Database;

const EMPTY: ImportPreview = {
  people: [],
  leaves: [],
  holidays: [],
  workItems: [],
  allocations: [],
  problems: [],
};

const adoItem = (id: string, patch: Partial<NewWorkItem> = {}): NewWorkItem => ({
  key: `id:${id}`,
  source: 'azure_devops',
  externalId: id,
  url: `https://dev.azure.com/acme/claims/_workitems/edit/${id}`,
  title: `Task ${id}`,
  type: 'Task',
  rawState: 'Active',
  stateCategory: 'in_progress',
  start: '2026-11-02',
  end: '2026-11-06',
  remainingDays: 2,
  estimateDays: null,
  parentTitle: null,
  parentUrl: null,
  notes: null,
  sourceRow: 2,
  ...patch,
});

async function seedTeam(name: string) {
  const orgId = await ensureOrganisation(db, `org_${name}_${crypto.randomUUID()}`, name);
  const org = scoped(orgId, db);
  const [team] = await org.insert(teams, [{ name: `${name} team` }]);
  await org.insert(people, [
    { teamId: team!.id, name: 'Yasir', email: 'yasir@acme.test' },
    { teamId: team!.id, name: 'Aditiya' },
  ]);
  return { orgId, teamId: team!.id, org };
}

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
});

afterAll(async () => {
  await testDb.close();
});

describe('commitImport: role preservation and missing scope isolation', () => {
  it('writes skills from Excel without overwriting an existing person role, and sets role only when empty/null', async () => {
    const s = await seedTeam('skills');
    const scope = { orgId: s.orgId, teamId: s.teamId };
    await s.org.updateWhere(people, eq(people.name, 'Yasir'), {
      role: 'Frontend Developer',
      skills: ['GraphQL'],
    });
    await s.org.updateWhere(people, eq(people.name, 'Aditiya'), { role: '' });

    await commitImport(db, scope, {
      ...EMPTY,
      people: [
        {
          key: 'yasir',
          name: 'Yasir',
          role: 'React / TypeScript',
          skills: ['React', 'TypeScript'],
          team: null,
          active: true,
          sourceRow: 4,
        },
        {
          key: 'aditiya',
          name: 'Aditiya',
          role: 'React, Next.js',
          skills: ['React', 'Next.js'],
          team: null,
          active: true,
          sourceRow: 5,
        },
      ],
    });

    const rows = await s.org.select(people);
    expect(rows.find((p) => p.name === 'Yasir')).toMatchObject({
      role: 'Frontend Developer',
      skills: ['React', 'TypeScript'],
    });
    expect(rows.find((p) => p.name === 'Aditiya')).toMatchObject({
      role: 'React, Next.js',
      skills: ['React', 'Next.js'],
    });

    // Empty skills on re-import keep existing skills and role intact.
    await commitImport(db, scope, {
      ...EMPTY,
      people: [
        { key: 'yasir', name: 'Yasir', role: null, skills: [], team: null, active: true, sourceRow: 4 },
      ],
    });
    expect((await s.org.select(people)).find((p) => p.name === 'Yasir')).toMatchObject({
      role: 'Frontend Developer',
      skills: ['React', 'TypeScript'],
    });
  });

  it('never flags live ADO items (with url) when committing an ad-hoc CSV preview (without url)', async () => {
    const s = await seedTeam('csv_vs_live');
    const scope = { orgId: s.orgId, teamId: s.teamId };
    await commitImport(db, scope, {
      ...EMPTY,
      workItems: [adoItem('100')],
    });
    await commitImport(db, scope, {
      ...EMPTY,
      workItems: [adoItem('200', { url: null })],
    });
    const rows = await s.org.select(workItems);
    expect(rows.map((w) => [w.externalId, w.isMissingFromLastImport]).sort()).toEqual([
      ['100', false],
      ['200', false],
    ]);
  });
});
