/** Import commit (Task 9): writes an `ImportPreview` in one transaction, idempotently (Review Focus 5). */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import { ensureOrganisation } from '@/db/organisations';
import { allocations, holidayCalendars, holidays, leaves, people, teams, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { commitImport } from '@/import/commit';
import type { ImportPreview, NewAllocation, NewWorkItem } from '@/import/types';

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

const alloc = (
  personKey: string,
  workItemKey: string,
  patch: Partial<NewAllocation> = {},
): NewAllocation => ({
  personKey,
  workItemKey,
  pinnedPct: null,
  start: null,
  end: null,
  sourceRow: 2,
  ...patch,
});

/** A fresh organisation with one team holding Yasir and Aditiya. */
async function seedOrg(name: string) {
  const orgId = await ensureOrganisation(db, `org_${name}_${crypto.randomUUID()}`, name);
  const org = scoped(orgId, db);
  const [team] = await org.insert(teams, [{ name: `${name} team` }]);
  await org.insert(people, [
    { teamId: team!.id, name: 'Yasir', email: 'yasir@acme.test' },
    { teamId: team!.id, name: 'Aditiya' },
  ]);
  return { orgId, teamId: team!.id, org };
}

const adoPreview = (ids: string[]): ImportPreview => ({
  ...EMPTY,
  workItems: ids.map((id) => adoItem(id)),
  allocations: ids.map((id) => alloc('yasir', `id:${id}`)),
});

const excelPreview: ImportPreview = {
  people: [
    { key: 'yasir', name: 'Yasir', role: 'Dev', skills: ['Dev'], team: null, active: true, sourceRow: 4 },
    { key: 'vishok', name: 'Vishok', role: 'QA', skills: ['QA'], team: null, active: true, sourceRow: 5 },
  ],
  leaves: [
    {
      personKey: 'vishok',
      from: '2026-11-23',
      to: '2026-11-24',
      halfFirst: false,
      halfLast: false,
      type: 'Casual',
      status: 'approved',
      note: null,
      sourceRow: 4,
    },
  ],
  holidays: [{ date: '2026-11-14', name: 'Diwali', half: false, note: null, sourceRow: 4 }],
  workItems: [
    adoItem('97810', { source: 'excel', title: 'Claims CR', type: 'Assignment', notes: 'from tracker' }),
    adoItem('x', {
      key: 'title:renewals',
      source: 'excel',
      externalId: null,
      url: null,
      title: 'Renewals',
      type: 'Assignment',
    }),
  ],
  allocations: [
    alloc('yasir', 'id:97810', { pinnedPct: 50, start: '2026-11-02', end: '2026-11-06' }),
    alloc('vishok', 'title:renewals'),
  ],
  problems: [],
};

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
});

afterAll(async () => {
  await testDb.close();
});

describe('commitImport: Azure DevOps', () => {
  let s: Awaited<ReturnType<typeof seedOrg>>;
  beforeEach(async () => {
    s = await seedOrg('ado');
  });
  const commit = (preview: ImportPreview, markMissing?: boolean) =>
    commitImport(
      db,
      { orgId: s.orgId, teamId: s.teamId, ...(markMissing === undefined ? {} : { markMissing }) },
      preview,
    );

  it('creates on the first commit and only updates on the second (Review Focus 5)', async () => {
    const preview = adoPreview(['1', '2', '3']);
    await expect(commit(preview)).resolves.toEqual({ created: 6, updated: 0, markedMissing: 0 });
    await expect(commit(preview)).resolves.toEqual({ created: 0, updated: 6, markedMissing: 0 });
    expect(await s.org.select(workItems)).toHaveLength(3);
    expect(await s.org.select(allocations)).toHaveLength(3);
  });

  it('updates ticket-owned fields by external id', async () => {
    await commit(adoPreview(['1']));
    await commit({
      ...adoPreview(['1']),
      workItems: [
        adoItem('1', { title: 'Renamed', rawState: 'Closed', stateCategory: 'done', start: null, end: null }),
      ],
    });
    const [item] = await s.org.select(workItems);
    expect(item).toMatchObject({
      title: 'Renamed',
      rawState: 'Closed',
      stateCategory: 'done',
      startDate: null,
    });
  });

  it('marks items missing from the new file, keeps them, and clears the flag when they reappear', async () => {
    await commit(adoPreview(['1', '2']));
    await expect(commit(adoPreview(['1']))).resolves.toMatchObject({ markedMissing: 1 });
    const flags = async () =>
      Object.fromEntries(
        (await s.org.select(workItems)).map((w) => [w.externalId, w.isMissingFromLastImport]),
      );
    expect(await flags()).toEqual({ '1': false, '2': true });
    await expect(commit(adoPreview(['1']))).resolves.toMatchObject({ markedMissing: 0 });
    await commit(adoPreview(['1', '2']));
    expect(await flags()).toEqual({ '1': false, '2': false });
  });

  it('marks nothing missing when asked not to (incremental sync) or when the file has no items', async () => {
    await commit(adoPreview(['1', '2']));
    await expect(commit(adoPreview(['1']), false)).resolves.toMatchObject({ markedMissing: 0 });
    await expect(commit(EMPTY)).resolves.toEqual({ created: 0, updated: 0, markedMissing: 0 });
    expect((await s.org.select(workItems)).every((w) => !w.isMissingFromLastImport)).toBe(true);
  });

  it('keeps the lead’s pinned % and app estimate and notes; follows the ticket’s assignee', async () => {
    await commit({ ...adoPreview(['1']), workItems: [adoItem('1', { estimateDays: 3 })] });
    const [item] = await s.org.select(workItems);
    const [a] = await s.org.select(allocations);
    await s.org.update(allocations, a!.id, { pinnedPct: 50 });
    await s.org.update(workItems, item!.id, { notes: 'lead note' });
    await commit(adoPreview(['1']));
    expect((await s.org.select(allocations))[0]?.pinnedPct).toBe(50);
    expect((await s.org.select(workItems))[0]).toMatchObject({ notes: 'lead note', estimateDays: 3 });

    await commit({ ...adoPreview(['1']), allocations: [alloc('aditiya', 'id:1')] });
    const [person] = await s.org.select(people, eq(people.name, 'Aditiya'));
    expect((await s.org.select(allocations)).map((x) => x.personId)).toEqual([person!.id]);
    await commit({ ...adoPreview(['1']), allocations: [] });
    expect(await s.org.select(allocations)).toEqual([]);
  });

  it('writes nothing when the preview refers to an unknown person or item', async () => {
    const bad = { ...adoPreview(['1']), allocations: [alloc('nobody', 'id:1')] };
    await expect(commit(bad)).rejects.toThrow(/nobody/);
    await expect(commit({ ...EMPTY, allocations: [alloc('yasir', 'id:404')] })).rejects.toThrow(/id:404/);
    expect(await s.org.select(workItems)).toEqual([]);
  });

  it('rejects an invalid preview', async () => {
    const bad = {
      ...adoPreview(['1']),
      workItems: [adoItem('1', { start: '2026-11-10', end: '2026-11-01' })],
    };
    await expect(commit(bad)).rejects.toThrow();
  });
});

describe('commitImport: Excel tracker', () => {
  it('upserts people, leave, holidays and title-keyed items, and never flags Azure DevOps items', async () => {
    const s = await seedOrg('excel');
    const scope = { orgId: s.orgId, teamId: s.teamId };
    await commitImport(db, scope, adoPreview(['1']));
    await expect(commitImport(db, scope, excelPreview)).resolves.toEqual({
      created: 7,
      updated: 1,
      markedMissing: 0,
    });

    const [team] = await s.org.select(teams);
    expect(team?.holidayCalendarId).not.toBeNull();
    expect((await s.org.select(holidays)).map((h) => [h.date, h.name])).toEqual([['2026-11-14', 'Diwali']]);
    expect((await s.org.select(people)).map((p) => [p.name, p.role]).sort()).toEqual([
      ['Aditiya', null],
      ['Vishok', 'QA'],
      ['Yasir', 'Dev'],
    ]);

    const again = {
      ...excelPreview,
      leaves: excelPreview.leaves.map((l) => ({ ...l, status: 'pending' as const })),
      workItems: excelPreview.workItems.map((w) => ({ ...w, title: w.title.toUpperCase() })),
      holidays: excelPreview.holidays.map((h) => ({ ...h, name: 'Deepavali' })),
    };
    again.workItems[1]!.title = 'renewals';
    await expect(commitImport(db, scope, again)).resolves.toEqual({
      created: 0,
      updated: 8,
      markedMissing: 0,
    });
    expect((await s.org.select(leaves)).map((l) => l.status)).toEqual(['pending']);
    expect((await s.org.select(holidays)).map((h) => h.name)).toEqual(['Deepavali']);
    expect(await s.org.select(holidayCalendars)).toHaveLength(1);
    expect(await s.org.select(workItems)).toHaveLength(3);
    expect((await s.org.select(workItems)).every((w) => !w.isMissingFromLastImport)).toBe(true);

    await expect(
      commitImport(db, scope, { ...excelPreview, workItems: [excelPreview.workItems[0]!], allocations: [] }),
    ).resolves.toMatchObject({ markedMissing: 1 });
    const flagged = (await s.org.select(workItems)).filter((w) => w.isMissingFromLastImport);
    expect(flagged.map((w) => [w.source, w.title])).toEqual([['excel', 'renewals']]);
  });
});

describe('commitImport: keys', () => {
  it('matches title-keyed items only within the team, and keeps the first of repeated rows', async () => {
    const s = await seedOrg('keys');
    const [other] = await s.org.insert(teams, [{ name: 'Other team' }]);
    const renewals = excelPreview.workItems[1]!;
    await commitImport(db, { orgId: s.orgId, teamId: other!.id }, { ...EMPTY, workItems: [renewals] });
    const vishok = excelPreview.people[1]!;
    const twice: ImportPreview = {
      ...EMPTY,
      people: [vishok, { ...vishok, role: 'Dev' }],
      workItems: [renewals, { ...renewals, title: 'Second' }],
    };
    await expect(commitImport(db, { orgId: s.orgId, teamId: s.teamId }, twice)).resolves.toEqual({
      created: 2,
      updated: 0,
      markedMissing: 0,
    });
    expect((await s.org.select(people, eq(people.name, 'Vishok'))).map((p) => p.role)).toEqual(['QA']);
    expect((await s.org.select(workItems)).map((w) => w.title)).toEqual(['Renewals', 'Renewals']);
  });
});

describe('commitImport: organisation isolation', () => {
  it('never reads or writes another organisation’s rows', async () => {
    const a = await seedOrg('alpha');
    const b = await seedOrg('beta');
    await commitImport(db, { orgId: b.orgId, teamId: b.teamId }, adoPreview(['1', '2']));
    const before = await b.org.select(workItems);

    await expect(commitImport(db, { orgId: a.orgId, teamId: a.teamId }, adoPreview(['1']))).resolves.toEqual({
      created: 2,
      updated: 0,
      markedMissing: 0,
    });
    expect(await b.org.select(workItems)).toEqual(before);
    expect(await b.org.select(allocations)).toHaveLength(2);
  });

  it('refuses a team from another organisation', async () => {
    const a = await seedOrg('gamma');
    const b = await seedOrg('delta');
    await expect(commitImport(db, { orgId: a.orgId, teamId: b.teamId }, adoPreview(['1']))).rejects.toThrow(
      /team/i,
    );
    expect(await b.org.select(workItems)).toEqual([]);
  });
});
