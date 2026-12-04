/** Task 10 server actions against PGlite: rules, results and what they write. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  allocations,
  holidays,
  leaves,
  people,
  stateMappings,
  teams,
  userSettings,
  workItems,
} from '@/db/schema';
import { scoped } from '@/db/scoped';
import { confirmImport, previewImport } from '@/features/imports';
import { createHoliday, createLeave, updateLeave } from '@/features/leave';
import { createPerson, updatePerson } from '@/features/people';
import { setStateMapping, setUserSettings, updateTeamSettings } from '@/features/settings';
import { createWorkItem, removeAllocation, setAllocation, updateWorkItem } from '@/features/work-items';

import { makeTracker } from '../fixtures/make-tracker';
import { harness } from './app-harness';
import { type SeededOrg, seedOrg } from './org-fixture';
import { createTestDb, type TestDb } from './test-db';

vi.mock('@/server/auth', async () => (await import('./app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('./app-harness')).mockClient(await orig()));

let testDb: TestDb;
let a: SeededOrg;

const org = () => scoped(a.orgId, testDb.db);

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  a = await seedOrg(testDb.db, 'actions');
  harness.session = { orgId: a.orgId, clerkUserId: a.clerkUserId };
});

afterAll(async () => {
  await testDb.close();
});

describe('updateWorkItem', () => {
  it('refuses an end before the start with END_BEFORE_START', async () => {
    // A manual item: a synced item's dates belong to Azure DevOps (tests/integrations/sync.test.ts).
    const result = await updateWorkItem({ id: a.item('Referral'), start: '2026-11-13', end: '2026-11-12' });
    expect(result).toEqual({
      ok: false,
      code: 'END_BEFORE_START',
      message: 'End date must be on or after start date',
    });
  });

  it('checks the merged dates when only one is sent', async () => {
    const id = a.item('Referral');
    expect(await updateWorkItem({ id, start: '2026-11-12', end: '2026-11-13' })).toMatchObject({ ok: true });
    const result = await updateWorkItem({ id, end: '2026-11-01' });
    expect(result).toMatchObject({ ok: false, code: 'END_BEFORE_START' });
  });

  it('saves new dates, notes and state', async () => {
    const id = a.item('Referral');
    const result = await updateWorkItem({
      id,
      start: '2026-11-16',
      end: '2026-11-17',
      notes: 'Pairing',
      stateCategory: 'in_progress',
    });
    expect(result).toEqual({ ok: true, data: { id } });
    const [row] = await org().select(workItems, eq(workItems.id, id));
    expect(row).toMatchObject({
      startDate: '2026-11-16',
      endDate: '2026-11-17',
      notes: 'Pairing',
      rawState: 'Active',
    });
  });

  it('returns INVALID_INPUT for a malformed id and NOT_FOUND for an unknown one', async () => {
    expect(await updateWorkItem({ id: 'nope' })).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(await updateWorkItem({ id: crypto.randomUUID() })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });
});

describe('people actions', () => {
  it('creates a person in the team and updates them', async () => {
    const created = await createPerson({
      name: 'Meera',
      adoIdentity: 'meera@example.com',
      skills: ['Angular'],
      capacityPct: 50,
    });
    if (!created.ok) throw new Error(created.message);
    const [row] = await org().select(people, eq(people.id, created.data.id));
    expect(row).toMatchObject({
      teamId: a.teamId,
      name: 'Meera',
      adoIdentity: 'meera@example.com',
      capacityPct: 50,
      skills: ['Angular'],
    });
    expect(await updatePerson({ id: created.data.id, isActive: false })).toMatchObject({ ok: true });
    const [after] = await org().select(people, eq(people.id, created.data.id));
    expect(after?.isActive).toBe(false);
  });

  it('refuses an empty name or missing Azure DevOps email', async () => {
    expect(await createPerson({ name: '  ', adoIdentity: 'meera@example.com' })).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Enter a name',
    });
    expect(await createPerson({ name: 'Meera', adoIdentity: '  ' })).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Enter an Azure DevOps email',
    });
  });
});

describe('work items and allocations', () => {
  it('creates a manual item and assigns, re-pins and unassigns a person', async () => {
    const created = await createWorkItem({ title: 'Spike', start: '2026-11-18', end: '2026-11-19' });
    if (!created.ok) throw new Error(created.message);
    const [item] = await org().select(workItems, eq(workItems.id, created.data.id));
    expect(item).toMatchObject({ source: 'manual', rawState: 'New', stateCategory: 'not_started' });

    const first = await setAllocation({
      workItemId: created.data.id,
      personId: a.person('Yasir'),
      pinnedPct: 50,
    });
    const second = await setAllocation({
      workItemId: created.data.id,
      personId: a.person('Yasir'),
      pinnedPct: 25,
    });
    if (!first.ok || !second.ok) throw new Error('setAllocation failed');
    expect(second.data.id).toBe(first.data.id);
    const [allocation] = await org().select(allocations, eq(allocations.id, first.data.id));
    expect(allocation?.pinnedPct).toBe(25);

    expect(await removeAllocation({ id: first.data.id })).toMatchObject({ ok: true });
    expect(await removeAllocation({ id: first.data.id })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });

  it('refuses a new item that ends before it starts', async () => {
    const result = await createWorkItem({ title: 'Backwards', start: '2026-11-18', end: '2026-11-17' });
    expect(result).toMatchObject({ ok: false, code: 'END_BEFORE_START' });
  });
});

describe('leave and holidays', () => {
  it('records leave and changes its status', async () => {
    const created = await createLeave({
      personId: a.person('Yasir'),
      from: '2026-11-23',
      to: '2026-11-24',
      type: 'Annual',
    });
    if (!created.ok) throw new Error(created.message);
    expect(await updateLeave({ id: created.data.id, status: 'pending', halfLast: true })).toMatchObject({
      ok: true,
    });
    const [row] = await org().select(leaves, eq(leaves.id, created.data.id));
    expect(row).toMatchObject({
      status: 'pending',
      isHalfLastDay: true,
      isHalfFirstDay: false,
      fromDate: '2026-11-23',
    });
  });

  it('refuses leave that ends before it starts, also when merged', async () => {
    const backwards = { personId: a.person('Yasir'), from: '2026-11-24', to: '2026-11-23', type: 'Annual' };
    expect(await createLeave(backwards)).toMatchObject({ ok: false, code: 'END_BEFORE_START' });
    expect(await updateLeave({ id: a.leaveId, to: '2026-01-01' })).toMatchObject({
      ok: false,
      code: 'END_BEFORE_START',
    });
    expect(await updateLeave({ id: crypto.randomUUID(), type: 'Sick' })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
  });

  it('adds a holiday to the team calendar, creating the calendar when the team has none', async () => {
    expect(await createHoliday({ date: '2026-12-25', name: 'Christmas' })).toMatchObject({ ok: true });
    const [team] = await org().select(teams);
    const days = await org().select(holidays, eq(holidays.calendarId, team?.holidayCalendarId ?? ''));
    expect(days.map((h) => h.name)).toContain('Christmas');
    expect(await createHoliday({ date: '2026-12-25', name: 'Again' })).toMatchObject({
      ok: false,
      code: 'CONFLICT',
    });

    const created = await testDb.db
      .insert(teams)
      .values({ organisationId: a.orgId, name: 'Backend' })
      .returning();
    const backend = created[0]?.id ?? '';
    expect(await createHoliday({ teamId: backend, date: '2026-12-25', name: 'Christmas' })).toMatchObject({
      ok: true,
    });
    const [after] = await org().select(teams, eq(teams.id, backend));
    expect(after?.holidayCalendarId).not.toBeNull();
  });
});

describe('settings actions', () => {
  it('updates team settings', async () => {
    const input = {
      workingWeekdays: [0, 1, 2, 3, 4],
      hoursPerDay: 7.5,
      skills: ['React', 'Node'],
      timezone: 'Asia/Dubai',
    };
    expect(await updateTeamSettings(input)).toMatchObject({ ok: true });
    const [team] = await org().select(teams, eq(teams.id, a.teamId));
    expect(team).toMatchObject(input);
  });

  it('refuses an unknown time zone and an empty week', async () => {
    const base = { workingWeekdays: [1], hoursPerDay: 8, skills: [], timezone: 'Asia/Kolkata' };
    expect(await updateTeamSettings({ ...base, timezone: 'Mars/Base' })).toMatchObject({
      code: 'INVALID_INPUT',
    });
    expect(await updateTeamSettings({ ...base, workingWeekdays: [] })).toMatchObject({
      code: 'INVALID_INPUT',
    });
  });

  it('sets a state mapping (insert, then change)', async () => {
    expect(await setStateMapping({ rawState: 'In Review', category: 'in_progress' })).toMatchObject({
      ok: true,
    });
    expect(await setStateMapping({ rawState: 'In Review', category: 'done' })).toMatchObject({ ok: true });
    const rows = await org().select(stateMappings, eq(stateMappings.rawState, 'In Review'));
    expect(rows).toMatchObject([{ category: 'done' }]);
  });

  it('saves Reduce motion for the signed-in user only', async () => {
    expect(await setUserSettings({ reduceMotion: true })).toMatchObject({ ok: true });
    harness.session = { orgId: a.orgId, clerkUserId: 'user_someone_else' };
    expect(await setUserSettings({ reduceMotion: false })).toMatchObject({ ok: true });
    harness.session = { orgId: a.orgId, clerkUserId: a.clerkUserId };
    const mine = await org().select(userSettings, eq(userSettings.clerkUserId, a.clerkUserId));
    expect(mine).toMatchObject([{ isReducedMotion: true }]);
  });
});

describe('imports', () => {
  const form = (fields: Record<string, string | File>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  };
  const xlsx = async () =>
    new File(
      [
        await makeTracker({
          Resources: [
            { 'Developer Name': 'Neha', 'Role / Skill': 'Dev', Team: 'FE', 'Active (Yes/No)': 'Yes' },
          ],
        }),
      ],
      'tracker.xlsx',
    );

  it('previews an Excel tracker without writing anything', async () => {
    const before = await org().select(people);
    const result = await previewImport(form({ kind: 'excel', file: await xlsx() }));
    if (!result.ok) throw new Error(result.message);
    expect(result.data).toMatchObject({ kind: 'excel', fileName: 'tracker.xlsx' });
    expect(result.data.preview.people.map((p) => p.name)).toEqual(['Neha']);
    expect(await org().select(people)).toHaveLength(before.length);
  });

  it('refuses a file over 5 MB, a file of the wrong shape and a missing file', async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.xlsx');
    expect(await previewImport(form({ kind: 'excel', file: big }))).toEqual({
      ok: false,
      code: 'INVALID_INPUT',
      message: 'That file is larger than 5 MB.',
    });
    const junk = new File(['not a workbook'], 'junk.xlsx');
    expect(await previewImport(form({ kind: 'excel', file: junk }))).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
    });
    const csv = new File(['ID,Title'], 'ado.csv');
    expect(await previewImport(form({ kind: 'azure_devops_csv', file: csv }))).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
    });
    expect(await previewImport(form({ kind: 'excel' }))).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  });

  it('confirms an Excel preview once: the people are written, a second confirm is NOT_FOUND', async () => {
    expect(await confirmImport({ previewId: crypto.randomUUID() })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    const preview = await previewImport(form({ kind: 'excel', file: await xlsx() }));
    if (!preview.ok) throw new Error(preview.message);
    const committed = await confirmImport({ previewId: preview.data.previewId });
    expect(committed).toMatchObject({ ok: true, data: { created: 1 } });
    expect((await org().select(people)).map((p) => p.name)).toContain('Neha');
    expect(await confirmImport({ previewId: preview.data.previewId })).toMatchObject({ code: 'NOT_FOUND' });
  });
});
