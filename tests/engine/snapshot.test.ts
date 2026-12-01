/** Nightly snapshots (Task 14): the rows a night stores, and period figures merged from them (spec §6 "History"). */
import { describe, expect, it } from 'vitest';

import { periodSummary } from '@/engine/period';
import { mergePeriod, type SnapshotDay, snapshotItemsSchema, snapshotRows } from '@/engine/snapshot';
import type { EngineInput } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const rowFor = (rows: ReturnType<typeof snapshotRows>, personId: string) =>
  rows.find((r) => r.personId === personId);

const withItem = (id: string, patch: Partial<EngineInput['workItems'][number]>): EngineInput => ({
  ...nov2026,
  workItems: nov2026.workItems.map((w) => (w.id === id ? { ...w, ...patch } : w)),
});

describe('snapshotRows', () => {
  it('stores Aditiya overloaded on 12 Nov with both items counted', () => {
    const aditiya = rowFor(snapshotRows(nov2026, '2026-11-12'), 'aditiya');
    expect(aditiya).toEqual({
      personId: 'aditiya',
      date: '2026-11-12',
      available: 1,
      load: 2,
      leave: 0,
      overloaded: true,
      items: [
        { workItemId: '97810', load: 1 },
        { workItemId: '98324', load: 1 },
      ],
    });
  });

  it('has one row per active person only', () => {
    const input: EngineInput = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, active: false } : p)),
    };
    const rows = snapshotRows(input, '2026-11-12');
    expect(rows.map((r) => r.personId)).toEqual(['vaibhav', 'shrey', 'vishok', 'aditiya', 'sanskar']);
  });

  it('stores leave and no load on a day off', () => {
    expect(rowFor(snapshotRows(nov2026, '2026-11-10'), 'shrey')).toMatchObject({
      available: 0,
      leave: 1,
      load: 0,
      overloaded: false,
      items: [],
    });
  });

  it('caps a part-timer’s leave at what they would have worked', () => {
    const input: EngineInput = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'shrey' ? { ...p, capacityPct: 50 } : p)),
    };
    expect(rowFor(snapshotRows(input, '2026-11-10'), 'shrey')).toMatchObject({ available: 0, leave: 0.5 });
  });

  it('computes the day as it was live that day: effort rates count from `date`, not from input.today', () => {
    // 97810 runs 5–18 Nov; Aditiya has 9 available days from 5 Nov (9 Nov is Deepavali), so 4.5 left is 0.5 a day.
    const input = withItem('97810', { remainingDays: 4.5 });
    const row = rowFor(snapshotRows(input, '2026-11-05'), 'aditiya');
    expect(row?.items).toEqual([{ workItemId: '97810', load: 0.5 }]);
  });
});

describe('snapshotItemsSchema', () => {
  it('reads back what a snapshot stores', () => {
    const items = rowFor(snapshotRows(nov2026, '2026-11-12'), 'aditiya')?.items;
    expect(snapshotItemsSchema.parse(items)).toEqual(items);
  });

  it('rejects anything else', () => {
    expect(snapshotItemsSchema.safeParse([{ workItemId: 1, load: 'x' }]).success).toBe(false);
    expect(snapshotItemsSchema.safeParse({}).success).toBe(false);
  });
});

const NOV_1_TO_13 = { from: '2026-11-01', to: '2026-11-13' };

/** The snapshots a night would have stored for every day from `from` to `to`, from `input`. */
const nights = (input: EngineInput, days: string[]): SnapshotDay[] =>
  days.flatMap((d) => snapshotRows(input, d));

const days = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);

describe('mergePeriod', () => {
  it('equals the live summary when there are no snapshots', () => {
    expect(mergePeriod(nov2026, NOV_1_TO_13, [])).toEqual(periodSummary(nov2026, NOV_1_TO_13));
  });

  it('equals the live summary when the snapshots match the live figures', () => {
    const stored = nights(nov2026, days(1, 9));
    expect(mergePeriod(nov2026, NOV_1_TO_13, stored)).toEqual(periodSummary(nov2026, NOV_1_TO_13));
  });

  it('keeps past days as stored when the data changes later', () => {
    const before = mergePeriod(nov2026, { from: '2026-11-01', to: '2026-11-09' }, []);
    const stored = nights(nov2026, days(1, 9));
    const changed = withItem('80021', { start: '2026-11-02', end: '2026-11-20' });
    expect(periodSummary(changed, { from: '2026-11-01', to: '2026-11-09' })).not.toEqual(before);
    expect(mergePeriod(changed, { from: '2026-11-01', to: '2026-11-09' }, stored)).toEqual(before);
  });

  it('ignores snapshots for today or later, and for people not in the input', () => {
    const stored = nights(withItem('80021', { start: '2026-11-02', end: '2026-11-20' }), days(10, 13));
    const stranger: SnapshotDay = { ...stored[0]!, personId: 'stranger', date: '2026-11-02' };
    expect(mergePeriod(nov2026, NOV_1_TO_13, [...stored, stranger])).toEqual(
      periodSummary(nov2026, NOV_1_TO_13),
    );
  });

  it('keeps a person who has since left for the days they were snapshotted', () => {
    const stored = nights(nov2026, days(2, 6));
    const left: EngineInput = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'vaibhav' ? { ...p, active: false } : p)),
    };
    const merged = mergePeriod(left, NOV_1_TO_13, stored);
    const vaibhav = merged.people.find((p) => p.personId === 'vaibhav');
    const asStored = periodSummary(nov2026, { from: '2026-11-02', to: '2026-11-06' }).people[0];
    expect(asStored?.personId).toBe('vaibhav');
    expect(vaibhav).toEqual(asStored);
    expect(merged.team.people).toBe(6);
    expect(merged.team.load).toBe(merged.people.reduce((sum, p) => sum + p.load, 0));
  });

  it('drops a person who has left and has no snapshots in the range', () => {
    const left: EngineInput = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'vaibhav' ? { ...p, active: false } : p)),
    };
    expect(mergePeriod(left, NOV_1_TO_13, []).people.map((p) => p.personId)).not.toContain('vaibhav');
  });
});
