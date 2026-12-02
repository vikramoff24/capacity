/** Task 16: what the Timeline grid shows per day, from the November fixture. */
import { describe, expect, it } from 'vitest';

import { buildTimelineView, dayChip, dayStatus, monthCells, shiftMonth, tasksOn } from '@/features/timeline';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const data = teamDataFromInput(nov2026, TEAM);
const aditiya = buildTimelineView(data, { personId: 'aditiya', month: '2026-11' });
const shrey = buildTimelineView(data, { personId: 'shrey', month: '2026-11' });
const day = (view: typeof aditiya, d: string) => {
  const found = view.days.find((x) => x.date === d);
  if (!found) throw new Error(d);
  return found;
};

describe('monthCells', () => {
  it('starts on Monday: 1 Nov 2026 is a Sunday, so six blanks come first, and pads to whole weeks', () => {
    const cells = monthCells(aditiya.days);
    expect(cells.slice(0, 6).every((c) => c.day === null)).toBe(true);
    expect(cells[6]?.day?.date).toBe('2026-11-01');
    expect(cells.length % 7).toBe(0);
    expect(cells.filter((c) => c.day !== null)).toHaveLength(30);
    expect(new Set(cells.map((c) => c.key)).size).toBe(cells.length);
  });

  it('is empty for no days', () => {
    expect(monthCells([])).toEqual([]);
  });
});

describe('dayChip', () => {
  it('labels assigned days with their %, over-capacity days as over, and the rest by kind', () => {
    expect(dayChip(day(aditiya, '2026-11-12'))).toEqual({ label: '200%', tone: 'over' });
    expect(dayChip(day(aditiya, '2026-11-10'))).toEqual({ label: '100%', tone: 'assigned' });
    expect(dayChip(day(aditiya, '2026-11-09'))).toEqual({ label: 'Holiday', tone: 'holiday' });
    expect(dayChip(day(aditiya, '2026-11-14'))).toBeNull();
    expect(dayChip(day(shrey, '2026-11-12'))).toEqual({ label: 'Leave', tone: 'leave' });
    const free = aditiya.days.find((d) => d.kind === 'free');
    expect(free && dayChip(free)).toEqual({ label: 'Free', tone: 'free' });
  });
});

describe('dayStatus', () => {
  it('says what the day is, in words', () => {
    expect(dayStatus(day(aditiya, '2026-11-12'))).toBe('200% booked · over capacity');
    expect(dayStatus(day(aditiya, '2026-11-10'))).toBe('100% booked');
    expect(dayStatus(day(aditiya, '2026-11-09'))).toBe('Holiday · Deepavali');
    expect(dayStatus(day(aditiya, '2026-11-14'))).toBe('Weekend');
    expect(dayStatus(day(shrey, '2026-11-12'))).toBe('On leave');
    expect(dayStatus({ ...day(aditiya, '2026-11-10'), kind: 'free', tentative: true })).toBe(
      'Free · leave pending',
    );
  });
});

describe('shiftMonth and tasksOn', () => {
  it('moves across year ends', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('lists the tasks whose window covers a day', () => {
    expect(tasksOn(aditiya.tasks, '2026-11-12').map((t) => t.workItemId)).toEqual(['97810', '98324']);
    expect(tasksOn(aditiya.tasks, '2026-11-25')).toEqual([]);
  });
});
