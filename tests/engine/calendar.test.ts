import { describe, expect, it } from 'vitest';

import { eachDay, workingDaysBetween, workingDayValue } from '@/engine/calendar';
import type { TeamCalendar } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const cal = nov2026.calendar;

describe('calendar (plan Task 3)', () => {
  it('counts 20 working days in November 2026', () => {
    expect(workingDaysBetween(cal, '2026-11-01', '2026-11-30')).toBe(20);
  });

  it('treats a full holiday on a working day as 0', () => {
    expect(workingDayValue(cal, '2026-11-09')).toBe(0); // Deepavali, Monday
  });

  it('treats a weekend day as 0', () => {
    expect(workingDayValue(cal, '2026-11-14')).toBe(0); // Saturday
  });

  it('treats a half holiday on a working day as 0.5', () => {
    const half: TeamCalendar = { ...cal, holidays: [{ date: '2026-11-10', name: 'x', half: true }] };
    expect(workingDayValue(half, '2026-11-10')).toBe(0.5);
  });

  it('supports a Sunday-start working week', () => {
    expect(workingDayValue({ ...cal, workingWeekdays: [0, 1, 2, 3, 4] }, '2026-11-15')).toBe(1);
  });

  it('lists each day inclusively across a month boundary', () => {
    expect(eachDay('2026-11-29', '2026-12-01')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
  });
});

describe('calendar edge cases', () => {
  it('returns no days when from is after to', () => {
    expect(eachDay('2026-11-10', '2026-11-09')).toEqual([]);
    expect(workingDaysBetween(cal, '2026-11-10', '2026-11-09')).toBe(0);
  });

  it('returns a single day when from equals to', () => {
    expect(eachDay('2026-11-10', '2026-11-10')).toEqual(['2026-11-10']);
  });

  it('crosses a year boundary without a timezone shift', () => {
    expect(eachDay('2026-12-31', '2027-01-01')).toEqual(['2026-12-31', '2027-01-01']);
  });

  it('crosses a leap day', () => {
    expect(eachDay('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
  });

  it('keeps a half holiday on a non-working weekday at 0', () => {
    const half: TeamCalendar = { ...cal, holidays: [{ date: '2026-11-14', name: 'x', half: true }] };
    expect(workingDayValue(half, '2026-11-14')).toBe(0); // Saturday
  });

  it('treats a holiday on a weekend as not reducing the working-day count', () => {
    // 1 Nov (Rajyotsava) is a Sunday, so only Deepavali removes a working day.
    expect(workingDaysBetween(cal, '2026-11-01', '2026-11-08')).toBe(5);
  });

  it('counts a half holiday as half a working day', () => {
    const half: TeamCalendar = { ...cal, holidays: [{ date: '2026-11-10', name: 'x', half: true }] };
    expect(workingDaysBetween(half, '2026-11-09', '2026-11-13')).toBe(4.5);
  });

  it('counts working days with a Sunday-to-Thursday week', () => {
    const sunThu: TeamCalendar = { ...cal, workingWeekdays: [0, 1, 2, 3, 4], holidays: [] };
    expect(workingDaysBetween(sunThu, '2026-11-01', '2026-11-07')).toBe(5);
  });

  it('rejects a value that is not an ISO date', () => {
    expect(() => eachDay('10/11/2026', '2026-11-12')).toThrow(RangeError);
    expect(() => workingDayValue(cal, '2026-02-30')).toThrow(RangeError);
  });
});

describe('nov2026 fixture', () => {
  it('has six active people at full capacity', () => {
    expect(nov2026.people.map((p) => p.id)).toEqual([
      'vaibhav',
      'shrey',
      'vishok',
      'aditiya',
      'yasir',
      'sanskar',
    ]);
    expect(nov2026.people.every((p) => p.active && p.capacityPct === 100)).toBe(true);
  });

  it('marks only 98324, 83869 and 101010 as not started among scheduled items', () => {
    const notStarted = nov2026.workItems.filter((w) => w.start !== null && w.stateCategory === 'not_started');
    expect(notStarted.map((w) => w.id).sort()).toEqual(['101010', '83869', '98324']);
  });

  it('has no effort on any item', () => {
    expect(nov2026.workItems.every((w) => w.remainingDays === null && w.estimateDays === null)).toBe(true);
  });

  it('links every allocation to a known person and work item', () => {
    const people = new Set(nov2026.people.map((p) => p.id));
    const items = new Set(nov2026.workItems.map((w) => w.id));
    expect(nov2026.allocations.every((a) => people.has(a.personId) && items.has(a.workItemId))).toBe(true);
    expect(new Set(nov2026.allocations.map((a) => a.id)).size).toBe(nov2026.allocations.length);
  });

  it('has 16 approved leave days on working days in November', () => {
    const days = nov2026.leaves.flatMap((l) =>
      eachDay(l.from, l.to).filter((d) => workingDayValue(cal, d) > 0),
    );
    expect(days).toHaveLength(16);
    expect(nov2026.leaves.every((l) => l.status === 'approved')).toBe(true);
  });
});
