/** Task 10 GET /api/v1/* route handlers against PGlite: shapes, errors and no N+1 queries. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as leaveGET } from '@/app/api/v1/leave/route';
import { GET as overviewGET } from '@/app/api/v1/overview/route';
import { GET as peopleGET } from '@/app/api/v1/people/route';
import { GET as exportGET } from '@/app/api/v1/reports/export/route';
import { GET as reportsGET } from '@/app/api/v1/reports/route';
import { GET as settingsGET } from '@/app/api/v1/settings/route';
import { GET as timelineGET } from '@/app/api/v1/timeline/route';
import { GET as workItemsGET } from '@/app/api/v1/work-items/route';
import { loadEngineInput } from '@/db/load-input';
import { allocations, integrationConnections, leaves, people, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { writeSnapshots } from '@/db/snapshots';
import { snapshotRows } from '@/engine/snapshot';
import { leaveViewSchema } from '@/features/leave';
import { overviewViewSchema } from '@/features/overview';
import { peopleViewSchema } from '@/features/people';
import { reportsViewSchema } from '@/features/reports';
import { settingsViewSchema } from '@/features/settings';
import { timelineViewSchema } from '@/features/timeline';
import { workItemsViewSchema } from '@/features/work-items';

import { getRequest, harness } from './app-harness';
import { type SeededOrg, seedOrg } from './org-fixture';
import { createTestDb, type TestDb } from './test-db';

vi.mock('@/server/auth', async () => (await import('./app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('./app-harness')).mockClient(await orig()));
vi.mock('@/env', () => ({ env: { APP_TODAY: '2026-11-10' } }));

const EXTRA_PEOPLE = 44;
/** A sync 2.5 minutes ago reads as "2 min ago". */
const SYNC_AGE_MS = 150_000;

let testDb: TestDb;
let small: SeededOrg;
let large: SeededOrg;
let queries: string[] = [];

const signIn = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

/** Grows a seeded team to 50 people, each with leave and an allocation. */
async function growTo50(o: SeededOrg) {
  const org = scoped(o.orgId, testDb.db);
  const extra = await org.insert(
    people,
    Array.from({ length: EXTRA_PEOPLE }, (_, i) => ({ teamId: o.teamId, name: `Dev ${i + 1}` })),
  );
  const items = await org.insert(
    workItems,
    extra.map((p) => ({
      teamId: o.teamId,
      title: `Task for ${p.name}`,
      type: 'Task',
      rawState: 'Active',
      stateCategory: 'in_progress' as const,
      startDate: '2026-11-02',
      endDate: '2026-11-27',
    })),
  );
  await org.insert(
    allocations,
    extra.map((p, i) => ({ personId: p.id, workItemId: items[i]?.id ?? '' })),
  );
  await org.insert(
    leaves,
    extra.map((p) => ({
      personId: p.id,
      fromDate: '2026-11-16',
      toDate: '2026-11-17',
      type: 'Annual',
      status: 'approved' as const,
    })),
  );
}

beforeAll(async () => {
  testDb = await createTestDb({ onQuery: (sql) => queries.push(sql) });
  harness.db = testDb.db;
  small = await seedOrg(testDb.db, 'small');
  large = await seedOrg(testDb.db, 'large');
  await growTo50(large);
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(() => {
  signIn(small);
  queries = [];
});

const ROUTES = [
  { name: 'overview', GET: overviewGET, schema: overviewViewSchema, path: 'overview' },
  {
    name: 'timeline',
    GET: timelineGET,
    schema: timelineViewSchema,
    path: 'timeline?person=aditiya&month=2026-11',
  },
  { name: 'people', GET: peopleGET, schema: peopleViewSchema, path: 'people' },
  { name: 'work items', GET: workItemsGET, schema: workItemsViewSchema, path: 'work-items?tab=backlog' },
  { name: 'leave', GET: leaveGET, schema: leaveViewSchema, path: 'leave?month=2026-11' },
  {
    name: 'reports',
    GET: reportsGET,
    schema: reportsViewSchema,
    path: 'reports?from=2026-11-01&to=2026-11-30',
  },
  { name: 'settings', GET: settingsGET, schema: settingsViewSchema, path: 'settings' },
] as const;

describe('GET /api/v1/*', () => {
  it.each(ROUTES)('$name returns a view that passes its schema', async ({ GET, schema, path }) => {
    const res = await GET(getRequest(path));
    expect(res.status).toBe(200);
    expect(schema.safeParse(await res.json()).success).toBe(true);
  });

  it('overview has the canvas KPIs for the seeded team (APP_TODAY 10 Nov)', async () => {
    const body = overviewViewSchema.parse(await (await overviewGET(getRequest('overview'))).json());
    expect(body.kpis).toEqual({ teamSize: 6, onLeaveToday: 3, overloadedThisWeek: 1, needAttention: 6 });
  });

  it('overview accepts ?week= and shifts the week strip and capacity range', async () => {
    const body = overviewViewSchema.parse(
      await (await overviewGET(getRequest('overview?week=2026-11-16'))).json(),
    );
    expect(body.week[0]?.date).toBe('2026-11-16');
    expect(body.capacityThisWeek).toMatchObject({ from: '2026-11-16', to: '2026-11-22' });
    expect(body.awayThisWeek.map((a) => a.name)).toEqual(['Shrey']);
  });

  it('timeline by slug shows Aditiya at 200% on 12 Nov', async () => {
    const body = timelineViewSchema.parse(
      await (await timelineGET(getRequest('timeline?person=aditiya&month=2026-11'))).json(),
    );
    expect(body.person?.name).toBe('Aditiya');
    expect(body.days.find((d) => d.date === '2026-11-12')).toMatchObject({ pct: 200, overloaded: true });
  });

  it('exports the report as csv, and refuses an unknown format or a reversed range', async () => {
    const res = await exportGET(getRequest('reports/export?format=csv&from=2026-11-01&to=2026-11-30'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="capacity-report-2026-11-01-to-2026-11-30.csv"',
    );
    const lines = (await res.text()).trim().split(/\r?\n/);
    expect(lines[0]).toBe('Person,Working,Leave,Available,Assigned,Free,Over days,Utilisation');
    expect(lines).toHaveLength(7);
    expect((await exportGET(getRequest('reports/export?format=pdf'))).status).toBe(400);
    const reversed = await exportGET(getRequest('reports/export?format=xlsx&from=2026-11-10&to=2026-11-01'));
    expect(reversed.status).toBe(422);
  });

  it('settings carry no connection until one is saved', async () => {
    const body = settingsViewSchema.parse(await (await settingsGET(getRequest('settings'))).json());
    expect(body.connection).toBeNull();
  });

  it('work items say how many minutes ago Azure DevOps last synced (null when never)', async () => {
    const read = async () =>
      workItemsViewSchema.parse(await (await workItemsGET(getRequest('work-items'))).json()).syncedMinutesAgo;
    expect(await read()).toBeNull();
    const org = scoped(small.orgId, testDb.db);
    const [conn] = await org.insert(integrationConnections, [
      {
        teamId: small.teamId,
        organizationUrl: 'https://dev.azure.com/example',
        project: 'Claims',
        areaPath: 'Claims',
        tokenCiphertext: 'x',
        tokenIv: 'x',
        tokenTag: 'x',
        tokenLast4: 'abcd',
        tokenExpiresOn: '2027-01-01',
        lastSuccessAt: new Date(Date.now() - SYNC_AGE_MS),
      },
    ]);
    expect(await read()).toBe(2);
    if (conn) await org.remove(integrationConnections, conn.id);
  });

  it('reports use stored snapshots for past days', async () => {
    const input = await loadEngineInput({
      db: testDb.db,
      orgId: small.orgId,
      teamId: small.teamId,
      today: '2026-11-03',
    });
    const rows = snapshotRows(input, '2026-11-02').map((r) => ({ ...r, available: 0, leave: 1 }));
    await writeSnapshots(testDb.db, small.orgId, rows);
    const body = reportsViewSchema.parse(
      await (await reportsGET(getRequest('reports?from=2026-11-02&to=2026-11-02'))).json(),
    );
    expect(body.totals.available).toBe(0);
  });

  it.each([
    { name: 'a malformed month', path: 'leave?month=2026-13', status: 400, code: 'INVALID_INPUT' },
    {
      name: 'an impossible overview week',
      path: 'overview?week=2026-02-31',
      status: 400,
      code: 'INVALID_INPUT',
    },
    { name: 'an unknown tab', path: 'work-items?tab=done', status: 400, code: 'INVALID_INPUT' },
    { name: 'an unknown person', path: 'timeline?person=nobody', status: 404, code: 'NOT_FOUND' },
    {
      name: 'a range ending before it starts',
      path: 'reports?from=2026-11-10&to=2026-11-01',
      status: 422,
      code: 'END_BEFORE_START',
    },
    {
      name: 'a range over a year',
      path: 'reports?from=2025-01-01&to=2026-11-01',
      status: 400,
      code: 'INVALID_INPUT',
    },
    { name: 'an unknown team', path: `overview?team=${crypto.randomUUID()}`, status: 404, code: 'NOT_FOUND' },
  ])('answers $name with the error shape', async ({ path, status, code }) => {
    const route = ROUTES.find((r) => path.startsWith(r.path.split('?')[0] ?? ''));
    const res = await (route?.GET ?? overviewGET)(getRequest(path));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code, message: expect.any(String) } });
  });

  it('answers 500 UNEXPECTED (and logs) when loading fails', async () => {
    harness.session = { orgId: 'not-a-uuid', clerkUserId: 'x' };
    const res = await overviewGET(getRequest('overview'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'UNEXPECTED', message: expect.any(String) } });
  });
});

describe('no N+1', () => {
  it.each(ROUTES)(
    '$name loads with the same number of SQL queries for 6 and for 50 people',
    async ({ GET, path }) => {
      const count = async (o: SeededOrg) => {
        signIn(o);
        queries = [];
        const res = await GET(getRequest(path));
        expect(res.status).toBe(200);
        return queries.length;
      };
      const six = await count(small);
      expect(six).toBeGreaterThan(2);
      expect(await count(large)).toBe(six);
    },
  );
});
