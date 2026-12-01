import { describe, expect, it } from 'vitest';

import { loadGrid } from '@/engine/load';
import type { EngineInput } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';
import { allocation, cell, item, itemLoad, totalLoad, withAllocation } from './load-helpers';

describe('loadGrid: load scales to the day (decisions 2026-12-01)', () => {
  it('gives a 100% flat item 0.5 on a half holiday, not an overload', () => {
    const half: EngineInput = {
      ...nov2026,
      calendar: {
        ...nov2026.calendar,
        holidays: [...nov2026.calendar.holidays, { date: '2026-11-17', name: 'Half day', half: true }],
      },
    };
    expect(cell(half, 'yasir', '2026-11-17')).toMatchObject({
      available: 0.5,
      holiday: 'Half day',
      load: 0.5,
      overloaded: false,
      items: [{ workItemId: '101010', load: 0.5 }],
    });
  });

  it('gives a 50%-capacity person 0.5 on a 100% item', () => {
    const part = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, capacityPct: 50 } : p)),
    };
    expect(cell(part, 'yasir', '2026-11-12')).toMatchObject({ available: 0.5, load: 0.5, overloaded: false });
  });

  it('scales a pinned % to the day too', () => {
    const halfLeave: EngineInput = {
      ...withAllocation('82174', { pinnedPct: 50 }),
      leaves: [
        {
          id: 'h',
          personId: 'vaibhav',
          from: '2026-11-20',
          to: '2026-11-20',
          halfFirst: true,
          halfLast: false,
          type: 'Annual',
          status: 'approved',
        },
      ],
    };
    expect(itemLoad(cell(halfLeave, 'vaibhav', '2026-11-20'), '82174')).toBe(0.25);
  });

  it('shares effort across assignees by available days: 6 over 10 + 5 days is 0.4 a day, 6 in total', () => {
    const input: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-16', end: '2026-11-27', remainingDays: 6 })],
      allocations: [
        allocation({ id: 'a1', personId: 'yasir' }), // 10 available days
        allocation({ id: 'a2', personId: 'vishok', end: '2026-11-20' }), // 5 available days
      ],
    };
    const grid = loadGrid(input, '2026-11-01', '2026-11-30');
    expect(itemLoad(grid.get('yasir')!.get('2026-11-24')!, 'w')).toBe(0.4);
    expect(itemLoad(grid.get('vishok')!.get('2026-11-17')!, 'w')).toBe(0.4);
    expect(itemLoad(grid.get('vishok')!.get('2026-11-24')!, 'w')).toBeUndefined();
    expect(totalLoad(grid, 'w')).toBeCloseTo(6, 5);
  });

  it("keeps one assignee's total equal to the remaining effort across a half day", () => {
    const input: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-16', end: '2026-11-20', remainingDays: 3 })],
      allocations: [allocation()],
      leaves: [
        {
          id: 'h',
          personId: 'yasir',
          from: '2026-11-18',
          to: '2026-11-18',
          halfFirst: true,
          halfLast: false,
          type: 'Annual',
          status: 'approved',
        },
      ],
    };
    const grid = loadGrid(input, '2026-11-16', '2026-11-20');
    expect(itemLoad(grid.get('yasir')!.get('2026-11-18')!, 'w')).toBeCloseTo(3 / 4.5 / 2, 2);
    expect(totalLoad(grid, 'w')).toBeCloseTo(3, 1);
  });

  it('gives zero load, finite, when no assignee has an available day left', () => {
    const input: EngineInput = {
      ...nov2026,
      workItems: [item({ start: '2026-11-12', end: '2026-11-13', remainingDays: 3 })],
      allocations: [
        allocation({ id: 'a1', personId: 'shrey' }),
        allocation({ id: 'a2', personId: 'yasir', pinnedPct: 50 }),
      ],
    };
    const grid = loadGrid(input, '2026-11-12', '2026-11-13');
    expect(grid.get('shrey')!.get('2026-11-12')!.load).toBe(0);
    expect(itemLoad(grid.get('yasir')!.get('2026-11-12')!, 'w')).toBe(0.5); // pinned, not sharing effort
  });
});
