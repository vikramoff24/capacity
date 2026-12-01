import { describe, expect, it } from 'vitest';

import { eachDay } from '@/engine/calendar';
import { allocationWindow, type DayCell, loadGrid } from '@/engine/load';
import type { Allocation, EngineInput, WorkItem } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const withItem = (id: string, patch: Partial<WorkItem>): EngineInput => ({
  ...nov2026,
  workItems: nov2026.workItems.map((w) => (w.id === id ? { ...w, ...patch } : w)),
});

const withAllocation = (workItemId: string, patch: Partial<Allocation>): EngineInput => ({
  ...nov2026,
  allocations: nov2026.allocations.map((a) => (a.workItemId === workItemId ? { ...a, ...patch } : a)),
});

const cell = (input: EngineInput, personId: string, d: string) =>
  loadGrid(input, d, d).get(personId)!.get(d)!;

const itemLoad = (c: DayCell, workItemId: string) => c.items.find((i) => i.workItemId === workItemId)?.load;

const item = (patch: Partial<WorkItem>): WorkItem => ({
  id: 'w',
  title: 'W',
  start: null,
  end: null,
  stateCategory: 'in_progress',
  remainingDays: null,
  estimateDays: null,
  ...patch,
});

const allocation = (patch: Partial<Allocation> = {}): Allocation => ({
  id: 'a',
  personId: 'yasir',
  workItemId: 'w',
  pinnedPct: null,
  start: null,
  end: null,
  ...patch,
});

describe('loadGrid (plan Task 5)', () => {
  const g = loadGrid(nov2026, '2026-11-01', '2026-11-30');

  it('adds overlapping allocations and flags the overload', () => {
    expect(g.get('aditiya')!.get('2026-11-12')!.load).toBe(2); // 97810 + 98324 overlap
    expect(g.get('aditiya')!.get('2026-11-12')!.overloaded).toBe(true);
  });

  it('counts no load on leave, sick days, weekends and holidays', () => {
    expect(g.get('vaibhav')!.get('2026-11-02')!.load).toBe(0); // sick day
    expect(g.get('shrey')!.get('2026-11-11')!.load).toBe(0); // on leave inside 28143's window
    expect(g.get('yasir')!.get('2026-11-14')!.load).toBe(0); // weekend
    expect(g.get('yasir')!.get('2026-11-09')!.load).toBe(0); // Deepavali
    expect(g.get('shrey')!.get('2026-11-11')!.items).toEqual([]);
  });

  it('fills each cell with availability, leave, tentative and holiday', () => {
    expect(g.get('shrey')!.get('2026-11-11')).toEqual({
      available: 0,
      leave: 1,
      tentative: false,
      holiday: null,
      load: 0,
      overloaded: false,
      items: [],
    });
    expect(g.get('yasir')!.get('2026-11-09')!.holiday).toBe('Deepavali');
    expect(g.get('yasir')!.get('2026-11-12')).toEqual({
      available: 1,
      leave: 0,
      tentative: false,
      holiday: null,
      load: 1,
      overloaded: false,
      items: [{ workItemId: '25982', load: 1 }],
    });
  });

  it('counts leave only on working days', () => {
    // Shrey's leave runs 10–20 Nov: the weekend of 14–15 Nov is not leave.
    expect(g.get('shrey')!.get('2026-11-14')!.leave).toBe(0);
    const leave = [...g.values()].reduce(
      (sum, row) => sum + [...row.values()].reduce((s, c) => s + c.leave, 0),
      0,
    );
    expect(leave).toBe(16); // canvas: 16 leave days in November
  });

  it('marks pending leave on a working day as tentative without subtracting it', () => {
    const pending = {
      ...nov2026,
      leaves: [
        {
          id: 'p',
          personId: 'yasir',
          from: '2026-11-13',
          to: '2026-11-16',
          halfFirst: false,
          halfLast: false,
          type: 'Annual',
          status: 'pending' as const,
        },
      ],
    };
    const pg = loadGrid(pending, '2026-11-13', '2026-11-16');
    expect(pg.get('yasir')!.get('2026-11-13')).toMatchObject({
      tentative: true,
      available: 1,
      leave: 0,
      load: 1,
    });
    expect(pg.get('yasir')!.get('2026-11-14')!.tentative).toBe(false); // weekend
  });

  it('reproduces the canvas month: 63 days of load, 2 overloaded days', () => {
    const cells = [...g.values()].flatMap((row) => [...row.values()]);
    expect(cells.reduce((s, c) => s + c.load, 0)).toBe(63);
    expect(cells.filter((c) => c.overloaded)).toHaveLength(2);
  });

  it('has one row per person and one cell per day in the range', () => {
    expect([...g.keys()]).toEqual(nov2026.people.map((p) => p.id));
    expect([...g.get('vaibhav')!.keys()]).toEqual(eachDay('2026-11-01', '2026-11-30'));
  });

  it('gives an inactive person a row (callers filter)', () => {
    const inactive = { ...nov2026, people: nov2026.people.map((p) => ({ ...p, active: p.id !== 'yasir' })) };
    expect(cell(inactive, 'yasir', '2026-11-12').load).toBe(1);
  });

  it('spreads remaining effort over the available days left (82174: 7 over 15)', () => {
    const eff = withItem('82174', { remainingDays: 7 });
    expect(
      loadGrid(eff, '2026-11-20', '2026-11-20')
        .get('vaibhav')!
        .get('2026-11-20')!
        .items.find((i) => i.workItemId === '82174')!.load,
    ).toBeCloseTo(7 / 15, 2);
    // The divisor does not depend on the grid range.
    expect(itemLoad(cell(eff, 'vaibhav', '2026-11-20'), '82174')).toBe(
      loadGrid(eff, '2026-11-01', '2026-11-30').get('vaibhav')!.get('2026-11-20')!.items[0]!.load,
    );
  });

  it('spec example: 8 days of work over 12 available days is about 0.67 a day', () => {
    const input: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-10', end: '2026-11-25', remainingDays: 8 })],
      allocations: [allocation()],
    };
    expect(itemLoad(cell(input, 'yasir', '2026-11-17'), 'w')).toBeCloseTo(8 / 12, 2);
  });

  it('falls back to the estimate when there is no remaining work', () => {
    const est = withItem('82174', { estimateDays: 3 });
    expect(itemLoad(cell(est, 'vaibhav', '2026-11-20'), '82174')).toBeCloseTo(3 / 15, 2);
  });

  it('uses the flat rule on days before today, even with effort known', () => {
    const past = withItem('25982', { remainingDays: 1 });
    expect(itemLoad(cell(past, 'yasir', '2026-11-05'), '25982')).toBe(1);
  });

  it('lets remaining effort above the available days push load over 1', () => {
    const over = withItem('83869', { remainingDays: 2 }); // one-day item, 2 days of work
    expect(cell(over, 'yasir', '2026-11-16')).toMatchObject({ load: 2, overloaded: true });
  });

  it('uses a pinned % over effort and the flat rule', () => {
    const pinned = withAllocation('82174', { pinnedPct: 50 });
    expect(itemLoad(cell(pinned, 'vaibhav', '2026-11-20'), '82174')).toBe(0.5);
    expect(itemLoad(cell(pinned, 'vaibhav', '2026-11-05'), '82174')).toBeUndefined(); // before the window
    const pinnedEff = {
      ...pinned,
      workItems: pinned.workItems.map((w) => (w.id === '82174' ? { ...w, remainingDays: 7 } : w)),
    };
    expect(itemLoad(cell(pinnedEff, 'vaibhav', '2026-11-20'), '82174')).toBe(0.5);
  });

  it('Review Focus 2: end before start counts no load anywhere', () => {
    const bad = withItem('83869', { start: '2026-11-20', end: '2026-11-16' });
    expect(
      loadGrid(bad, '2026-11-16', '2026-11-20')
        .get('yasir')!
        .get('2026-11-16')!
        .items.some((i) => i.workItemId === '83869'),
    ).toBe(false);
    const oneDate = withItem('83869', { start: null });
    expect(cell(oneDate, 'yasir', '2026-11-16').items).toEqual([]);
  });

  it('stops counting done and removed items', () => {
    const done = withItem('98324', { stateCategory: 'done' });
    expect(loadGrid(done, '2026-11-12', '2026-11-12').get('aditiya')!.get('2026-11-12')!.load).toBe(1);
    const removed = withItem('98324', { stateCategory: 'removed' });
    expect(cell(removed, 'aditiya', '2026-11-12').load).toBe(1);
  });

  it('Review Focus 3: remaining effort with zero available days left gives load 0, finite', () => {
    const gone = withItem('28143', { remainingDays: 2 });
    const c = loadGrid(gone, '2026-11-10', '2026-11-11').get('shrey')!.get('2026-11-11')!;
    expect(Number.isFinite(c.load)).toBe(true);
    expect(c.load).toBe(0);
  });

  it('gives an item with effort but no available day in its future window no load and no NaN', () => {
    // Window entirely on leave days in the future: divisor 0.
    const input: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-12', end: '2026-11-13', remainingDays: 3 })],
      allocations: [allocation({ personId: 'shrey' })],
    };
    const row = loadGrid(input, '2026-11-12', '2026-11-13').get('shrey')!;
    for (const c of row.values()) expect(c.load).toBe(0);
  });

  it('skips allocations to unknown people or items', () => {
    const input: EngineInput = {
      ...nov2026,
      allocations: [
        ...nov2026.allocations,
        allocation({ id: 'x1', personId: 'nobody', workItemId: '25982' }),
        allocation({ id: 'x2', personId: 'yasir', workItemId: 'missing' }),
      ],
    };
    const gi = loadGrid(input, '2026-11-12', '2026-11-12');
    expect(gi.has('nobody')).toBe(false);
    expect(gi.get('yasir')!.get('2026-11-12')!.load).toBe(1);
  });

  it('returns empty rows when from is after to', () => {
    expect(loadGrid(nov2026, '2026-11-30', '2026-11-01').get('yasir')!.size).toBe(0);
  });

  it('rounds loads to 2 dp and compares rounded figures for overload', () => {
    const thirds: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-16', end: '2026-11-18', remainingDays: 1 })],
      allocations: [allocation()],
    };
    expect(cell(thirds, 'yasir', '2026-11-17')).toMatchObject({ load: 0.33, overloaded: false });
  });
});

describe('allocationWindow', () => {
  const w = item({ start: '2026-11-10', end: '2026-11-20' });

  it("follows the item's dates by default", () => {
    expect(allocationWindow(allocation(), w)).toEqual({ start: '2026-11-10', end: '2026-11-20' });
  });

  it("lets the allocation's own dates override the item's", () => {
    expect(allocationWindow(allocation({ start: '2026-11-17', end: '2026-11-19' }), w)).toEqual({
      start: '2026-11-17',
      end: '2026-11-19',
    });
    expect(allocationWindow(allocation({ end: '2026-11-12' }), w)).toEqual({
      start: '2026-11-10',
      end: '2026-11-12',
    });
  });

  it('is null when a date is missing or the end is before the start', () => {
    expect(allocationWindow(allocation(), item({ start: '2026-11-10' }))).toBeNull();
    expect(allocationWindow(allocation(), item({ end: '2026-11-10' }))).toBeNull();
    expect(allocationWindow(allocation({ start: '2026-11-21' }), w)).toBeNull();
  });

  it('accepts a one-day window', () => {
    expect(allocationWindow(allocation(), item({ start: '2026-11-16', end: '2026-11-16' }))).toEqual({
      start: '2026-11-16',
      end: '2026-11-16',
    });
  });
});
