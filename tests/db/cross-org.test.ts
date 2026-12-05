/**
 * Task 10 security: signed in to organisation B, no action and no GET route can read or change anything of
 * organisation A (docs/react-coding-standards.md § 9). One parameterised test over all of them.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { GET as leaveGET } from '@/app/api/v1/leave/route';
import { GET as overviewGET } from '@/app/api/v1/overview/route';
import { GET as peopleGET } from '@/app/api/v1/people/route';
import { GET as reportsGET } from '@/app/api/v1/reports/route';
import { GET as settingsGET } from '@/app/api/v1/settings/route';
import { GET as timelineGET } from '@/app/api/v1/timeline/route';
import { GET as workItemsGET } from '@/app/api/v1/work-items/route';
import type { Database } from '@/db/client';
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
import { addStateMapping, setStateMapping, setUserSettings, updateTeamSettings } from '@/features/settings';
import { createWorkItem, removeAllocation, setAllocation, updateWorkItem } from '@/features/work-items';
import type { ActionResult } from '@/lib/errors';

import { makeTracker } from '../fixtures/make-tracker';
import { getRequest, harness } from './app-harness';
import { type SeededOrg, seedOrg } from './org-fixture';
import { createTestDb, type TestDb } from './test-db';

vi.mock('@/server/auth', async () => (await import('./app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('./app-harness')).mockClient(await orig()));

let testDb: TestDb;
let a: SeededOrg;
let b: SeededOrg;
let previewOfA: string;

const as = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

/** Everything organisation A owns, to prove nothing changed. */
async function snapshotOf(db: Database, orgId: string) {
  const org = scoped(orgId, db);
  const tables = [
    people,
    workItems,
    allocations,
    leaves,
    holidays,
    teams,
    stateMappings,
    userSettings,
  ] as const;
  const rows = await Promise.all(tables.map((t) => org.select(t)));
  return JSON.stringify(rows.map((r) => r.map(({ updatedAt: _u, ...rest }) => rest)));
}

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  a = await seedOrg(testDb.db, 'alpha');
  b = await seedOrg(testDb.db, 'beta');
  as(a);
  const form = new FormData();
  form.set('kind', 'excel');
  form.set('file', new File([await makeTracker({ Resources: [{ 'Developer Name': 'Neha' }] })], 't.xlsx'));
  const preview = await previewImport(form);
  if (!preview.ok) throw new Error(preview.message);
  previewOfA = preview.data.previewId;
});

afterAll(async () => {
  await testDb.close();
});

const day = { from: '2026-11-23', to: '2026-11-24' };

/** Every action, called by B with A's ids. */
const ACTIONS: [string, () => Promise<ActionResult<unknown>>][] = [
  [
    'createPerson in A’s team',
    () => createPerson({ teamId: a.teamId, name: 'Intruder', adoIdentity: 'intruder@example.com' }),
  ],
  ['updatePerson', () => updatePerson({ id: a.person('Aditiya'), name: 'Hacked' })],
  ['createWorkItem in A’s team', () => createWorkItem({ teamId: a.teamId, title: 'Intruder' })],
  ['updateWorkItem', () => updateWorkItem({ id: a.item('98324'), title: 'Hacked' })],
  [
    'setAllocation on A’s item',
    () => setAllocation({ workItemId: a.item('98324'), personId: b.person('Yasir'), pinnedPct: 50 }),
  ],
  [
    'setAllocation for A’s person',
    () => setAllocation({ workItemId: b.item('98324'), personId: a.person('Yasir'), pinnedPct: 50 }),
  ],
  ['removeAllocation', () => removeAllocation({ id: a.allocationId })],
  ['createLeave for A’s person', () => createLeave({ personId: a.person('Yasir'), ...day, type: 'Annual' })],
  ['updateLeave', () => updateLeave({ id: a.leaveId, status: 'rejected' })],
  ['createHoliday in A’s team', () => createHoliday({ teamId: a.teamId, date: '2026-12-25', name: 'X' })],
  [
    'updateTeamSettings of A’s team',
    () =>
      updateTeamSettings({
        teamId: a.teamId,
        workingWeekdays: [1],
        hoursPerDay: 1,
        skills: [],
        timezone: 'UTC',
      }),
  ],
  ['confirmImport of A’s preview', () => confirmImport({ previewId: previewOfA })],
];

/** Actions with no id to point at A: B's call only touches B. */
const OWN_ONLY: [string, () => Promise<ActionResult<unknown>>][] = [
  ['setStateMapping', () => setStateMapping({ rawState: 'New', category: 'done' })],
  ['addStateMapping', () => addStateMapping({ rawState: 'Code Review', category: 'in_progress' })],
  ['setUserSettings', () => setUserSettings({ reduceMotion: true })],
];

/** Every GET route, called by B naming A's team or person. */
const ROUTES: [string, () => Promise<Response>][] = [
  ['overview', () => overviewGET(getRequest(`overview?team=${a.teamId}`))],
  ['timeline (A’s team)', () => timelineGET(getRequest(`timeline?team=${a.teamId}`))],
  ['timeline (A’s person)', () => timelineGET(getRequest(`timeline?person=${a.person('Aditiya')}`))],
  ['people', () => peopleGET(getRequest(`people?team=${a.teamId}`))],
  ['work items', () => workItemsGET(getRequest(`work-items?team=${a.teamId}`))],
  ['leave', () => leaveGET(getRequest(`leave?team=${a.teamId}`))],
  ['reports', () => reportsGET(getRequest(`reports?team=${a.teamId}`))],
  ['settings', () => settingsGET(getRequest(`settings?team=${a.teamId}`))],
];

describe('cross-organisation access', () => {
  it.each(ACTIONS)('%s fails and changes nothing of A', async (_, call) => {
    const before = await snapshotOf(testDb.db, a.orgId);
    as(b);
    const result = await call();
    expect(result).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(await snapshotOf(testDb.db, a.orgId)).toBe(before);
  });

  it.each(OWN_ONLY)('%s by B leaves A unchanged', async (_, call) => {
    const before = await snapshotOf(testDb.db, a.orgId);
    as(b);
    expect(await call()).toMatchObject({ ok: true });
    expect(await snapshotOf(testDb.db, a.orgId)).toBe(before);
  });

  it.each(ROUTES)('GET %s answers 404 and leaks nothing', async (_, call) => {
    as(b);
    const res = await call();
    expect(res.status).toBe(404);
    const body = JSON.stringify(await res.json());
    expect(body).toContain('NOT_FOUND');
    expect(body).not.toContain(a.teamId);
  });

  it('B’s own overview never lists A’s people', async () => {
    const [aditiyaOfA] = await scoped(a.orgId, testDb.db).select(people, eq(people.name, 'Aditiya'));
    as(b);
    const body = JSON.stringify(await (await overviewGET(getRequest('overview'))).json());
    expect(body).not.toContain(aditiyaOfA?.id ?? 'missing');
  });
});
