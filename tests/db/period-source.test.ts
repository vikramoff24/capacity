/** Period source (Task 14): past days from snapshots, today and later live (spec §6 "History"). */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Database } from '@/db/client';
import { periodSource } from '@/db/period-source';
import { dailySnapshots } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { readSnapshots, writeSnapshots } from '@/db/snapshots';
import { eachDay } from '@/engine/calendar';
import { periodSummary } from '@/engine/period';
import { snapshotRows } from '@/engine/snapshot';
import type { EngineInput } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';
import { fakeLoader, type SeededTeam, seedNovemberTeam, withDbIds } from './snapshot-fixture';
import { createTestDb, type TestDb } from './test-db';

let testDb: TestDb;
let db: Database;
let alpha: SeededTeam;
let beta: SeededTeam;
let current: EngineInput;

const moved80021 = (): EngineInput => ({
  ...nov2026,
  workItems: nov2026.workItems.map((w) =>
    w.id === '80021' ? { ...w, start: '2026-11-02', end: '2026-11-20' } : w,
  ),
});

/** What the nightly job would have written for each day from `from` to `to` (each night is that day's "today"). */
async function snapshotNights(team: SeededTeam, input: EngineInput, range: { from: string; to: string }) {
  for (const d of eachDay(range.from, range.to)) {
    await writeSnapshots(db, team.orgId, snapshotRows(withDbIds(input, team.ids), d));
  }
}

const source = (team: SeededTeam, range: { from: string; to: string }, today: string) =>
  periodSource({
    db,
    orgId: team.orgId,
    teamId: team.teamId,
    range,
    today,
    loadInput: fakeLoader(team, () => current).load,
  });

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  alpha = await seedNovemberTeam(db, 'org_alpha');
  beta = await seedNovemberTeam(db, 'org_beta');
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  current = nov2026;
  await db.delete(dailySnapshots);
});

describe('periodSource', () => {
  it('keeps 1–9 Nov unchanged after item 80021’s dates change', async () => {
    const range = { from: '2026-11-01', to: '2026-11-09' };
    await snapshotNights(alpha, nov2026, range);
    const before = await source(alpha, range, '2026-11-10');

    current = moved80021();
    const after = await source(alpha, range, '2026-11-10');

    expect(after).toEqual(before);
    expect(periodSummary(withDbIds(current, alpha.ids), range).team.load).not.toBe(before.team.load);
    expect(before.team).toEqual(periodSummary(withDbIds(nov2026, alpha.ids), range).team);
  });

  it('reads yesterday from its snapshot and today and tomorrow live', async () => {
    await snapshotNights(alpha, nov2026, { from: '2026-11-10', to: '2026-11-10' });
    current = moved80021();

    const merged = await source(alpha, { from: '2026-11-10', to: '2026-11-12' }, '2026-11-11');

    const stored = periodSummary(withDbIds(nov2026, alpha.ids), { from: '2026-11-10', to: '2026-11-10' });
    const live = periodSummary(withDbIds(current, alpha.ids), { from: '2026-11-11', to: '2026-11-12' });
    expect(merged.team.load).toBe(stored.team.load + live.team.load);
    expect(merged.team.available).toBe(stored.team.available + live.team.available);
    expect(merged.team.overloadDays).toBe(stored.team.overloadDays + live.team.overloadDays);
    const vaibhav = alpha.ids.get('vaibhav');
    const load = (s: typeof stored) => s.people.find((p) => p.personId === vaibhav)?.load ?? 0;
    expect(merged.people.find((p) => p.personId === vaibhav)?.load).toBe(load(stored) + load(live));
  });

  it('computes everything live for a range that starts today', async () => {
    await snapshotNights(alpha, moved80021(), { from: '2026-11-10', to: '2026-11-12' });
    const range = { from: '2026-11-10', to: '2026-11-12' };
    expect(await source(alpha, range, '2026-11-10')).toEqual(
      periodSummary(withDbIds(nov2026, alpha.ids), range),
    );
  });

  it('never reads another organisation’s snapshots', async () => {
    const range = { from: '2026-11-02', to: '2026-11-06' };
    await snapshotNights(beta, moved80021(), range);
    expect(await source(alpha, range, '2026-11-10')).toEqual(
      periodSummary(withDbIds(nov2026, alpha.ids), range),
    );
  });
});

describe('writeSnapshots', () => {
  it('upserts on (person, date): running a night twice never duplicates', async () => {
    const day = { from: '2026-11-12', to: '2026-11-12' };
    await snapshotNights(alpha, moved80021(), day);
    await snapshotNights(alpha, nov2026, day);

    const rows = await readSnapshots(db, alpha.orgId, { personIds: [...alpha.ids.values()], range: day });
    expect(rows).toHaveLength(6);
    const aditiya = rows.find((r) => r.personId === alpha.ids.get('aditiya'));
    expect(aditiya).toMatchObject({
      load: 2,
      overloaded: true,
      items: [
        { workItemId: '97810', load: 1 },
        { workItemId: '98324', load: 1 },
      ],
    });
  });

  it('refuses rows for another organisation’s people and leaves their snapshots alone', async () => {
    const day = { from: '2026-11-12', to: '2026-11-12' };
    await snapshotNights(alpha, nov2026, day);
    const alphaRows = snapshotRows(withDbIds(moved80021(), alpha.ids), '2026-11-12');

    await expect(writeSnapshots(db, beta.orgId, alphaRows)).rejects.toThrow(/another organisation/);

    const all = await db.select().from(dailySnapshots).where(eq(dailySnapshots.organisationId, beta.orgId));
    expect(all).toHaveLength(0);
    const kept = await scoped(alpha.orgId, db).select(dailySnapshots);
    expect(kept).toHaveLength(6);
    expect(kept.find((r) => r.personId === alpha.ids.get('vaibhav'))?.load).toBe(
      snapshotRows(withDbIds(nov2026, alpha.ids), '2026-11-12').find(
        (r) => r.personId === alpha.ids.get('vaibhav'),
      )?.load,
    );
  });

  it('writes nothing for an empty night', async () => {
    await writeSnapshots(db, alpha.orgId, []);
    expect(await scoped(alpha.orgId, db).select(dailySnapshots)).toHaveLength(0);
  });
});
