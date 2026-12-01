/** POST /api/cron/snapshot (Task 14): authorised by CRON_SECRET, snapshots yesterday per team, idempotent. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import type { LoadEngineInput } from '@/db/period-source';
import { dailySnapshots } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { createLogger, type LogFields } from '@/lib/logger';
import { handleSnapshotCron } from '@/server/snapshot-job';

import { fakeLoader, type SeededTeam, seedNovemberTeam } from '../db/snapshot-fixture';
import { createTestDb, type TestDb } from '../db/test-db';
import { nov2026 } from '../fixtures/nov-2026';

const SECRET = 'a-cron-secret-of-sixteen-plus';
/** 20:00 UTC on 10 Nov is already 11 Nov in Asia/Kolkata, so "yesterday" there is 10 Nov. */
const NOW = new Date('2026-11-10T20:00:00Z');

let testDb: TestDb;
let db: Database;
let alpha: SeededTeam;
let beta: SeededTeam;
let lines: { level: string; msg: string; fields: LogFields }[];

const log = () => {
  const base = createLogger();
  const capture =
    (level: string) =>
    (msg: string, fields: LogFields = {}) =>
      lines.push({ level, msg, fields });
  return { ...base, info: capture('info'), warn: capture('warn'), error: capture('error') };
};

function loaderFor(teams: SeededTeam[], failFor?: string): LoadEngineInput {
  const loaders = new Map(teams.map((t) => [t.teamId, fakeLoader(t, () => nov2026).load]));
  return (query) => {
    const load = loaders.get(query.teamId);
    if (!load || query.orgId === failFor) return Promise.reject(new Error('boom'));
    return load(query);
  };
}

const request = (authorization?: string) =>
  new Request('http://localhost/api/cron/snapshot', {
    method: 'POST',
    headers: authorization ? { authorization, 'x-request-id': 'req-1' } : { 'x-request-id': 'req-1' },
  });

const run = (req: Request, opts: { secret?: string; failFor?: string; appToday?: string } = {}) =>
  handleSnapshotCron(req, {
    db,
    secret: 'secret' in opts ? opts.secret : SECRET,
    loadInput: loaderFor([alpha, beta], opts.failFor),
    log: log(),
    now: () => NOW,
    appToday: opts.appToday,
  });

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  alpha = await seedNovemberTeam(db, 'org_cron_alpha');
  beta = await seedNovemberTeam(db, 'org_cron_beta');
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  lines = [];
  await db.delete(dailySnapshots);
});

describe('handleSnapshotCron', () => {
  it.each([
    ['no header', undefined, SECRET],
    ['a wrong secret', `Bearer wrong-secret-value-123`, SECRET],
    ['a non-bearer scheme', `Basic ${SECRET}`, SECRET],
    ['no CRON_SECRET configured', `Bearer ${SECRET}`, undefined],
  ])('returns 401 with %s and writes nothing', async (_, authorization, secret) => {
    const res = await run(request(authorization), { secret });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED', message: expect.any(String) } });
    expect(await db.select().from(dailySnapshots)).toHaveLength(0);
  });

  it('snapshots yesterday in the team’s timezone for every organisation', async () => {
    const res = await run(request(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ organisations: 2, teams: 2, rows: 12, failed: 0 });

    const rows = await scoped(alpha.orgId, db).select(dailySnapshots);
    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((r) => r.date))).toEqual(new Set(['2026-11-10']));
    expect(rows.find((r) => r.personId === alpha.ids.get('shrey'))).toMatchObject({ leave: 1, available: 0 });
  });

  it('uses APP_TODAY when set', async () => {
    await run(request(`Bearer ${SECRET}`), { appToday: '2026-11-13' });
    const rows = await scoped(beta.orgId, db).select(dailySnapshots);
    expect(rows.find((r) => r.personId === beta.ids.get('aditiya'))).toMatchObject({
      date: '2026-11-12',
      load: 2,
      isOverloaded: true,
    });
  });

  it('is idempotent: a second run updates the same rows', async () => {
    await run(request(`Bearer ${SECRET}`));
    await run(request(`Bearer ${SECRET}`));
    expect(await db.select().from(dailySnapshots)).toHaveLength(12);
  });

  it('logs one line per organisation, with no secret', async () => {
    await run(request(`Bearer ${SECRET}`));
    const done = lines.filter((l) => l.msg === 'snapshot.organisation.done');
    expect(done.map((l) => l.fields.orgId).sort()).toEqual([alpha.orgId, beta.orgId].sort());
    expect(done[0]?.fields).toMatchObject({ requestId: 'req-1', teams: 1, rows: 6, dates: ['2026-11-10'] });
    expect(JSON.stringify(lines)).not.toContain(SECRET);
  });

  it('keeps going when one organisation fails, and reports 500', async () => {
    const res = await run(request(`Bearer ${SECRET}`), { failFor: alpha.orgId });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'SNAPSHOT_FAILED', message: expect.any(String) } });
    expect(await scoped(beta.orgId, db).select(dailySnapshots)).toHaveLength(6);
    expect(await scoped(alpha.orgId, db).select(dailySnapshots)).toHaveLength(0);
    const failed = lines.find((l) => l.msg === 'snapshot.organisation.failed');
    expect(failed).toMatchObject({ level: 'error', fields: { orgId: alpha.orgId, requestId: 'req-1' } });
  });
});
