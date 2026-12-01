import { describe, expect, it } from 'vitest';

import { availableOn, leaveOn, tentativeOn } from '@/engine/availability';
import type { EngineInput, Leave } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const yasirLeave = (l: Partial<Leave> & Pick<Leave, 'from' | 'to'>): Leave => ({
  id: 'x',
  personId: 'yasir',
  halfFirst: false,
  halfLast: false,
  type: 'Annual',
  status: 'approved',
  ...l,
});

const withLeaves = (leaves: Leave[]): EngineInput => ({ ...nov2026, leaves });

describe('availability (plan Task 4)', () => {
  it('is 0 on annual leave and on a sick day, 1 on a free working day', () => {
    expect(availableOn(nov2026, 'shrey', '2026-11-12')).toBe(0); // annual leave
    expect(availableOn(nov2026, 'vaibhav', '2026-11-02')).toBe(0); // sick day
    expect(availableOn(nov2026, 'yasir', '2026-11-12')).toBe(1);
  });

  it('counts overlapping duplicate leave once', () => {
    const dup = {
      ...nov2026,
      leaves: [...nov2026.leaves, { ...nov2026.leaves.find((l) => l.personId === 'vishok')!, id: 'dup' }],
    };
    expect(leaveOn(dup.leaves, { personId: 'vishok', d: '2026-11-10', statuses: ['approved'] })).toBe(1);
    expect(availableOn(dup, 'vishok', '2026-11-10')).toBe(0);
  });

  it('takes half a day on the last day of a half-last leave', () => {
    const half = withLeaves([
      {
        id: 'h',
        personId: 'yasir',
        from: '2026-11-12',
        to: '2026-11-13',
        halfFirst: false,
        halfLast: true,
        type: 'Annual',
        status: 'approved' as const,
      },
    ]);
    expect(availableOn(half, 'yasir', '2026-11-13')).toBe(0.5);
    expect(availableOn(half, 'yasir', '2026-11-12')).toBe(0);
  });

  it('does not subtract pending leave but marks the day tentative', () => {
    const pend = withLeaves([
      {
        id: 'p',
        personId: 'yasir',
        from: '2026-11-23',
        to: '2026-11-24',
        halfFirst: false,
        halfLast: false,
        type: 'Annual',
        status: 'pending' as const,
      },
    ]);
    expect(availableOn(pend, 'yasir', '2026-11-23')).toBe(1);
    expect(tentativeOn(pend, 'yasir', '2026-11-23')).toBe(true);
  });

  it('scales by capacity for a part-time person', () => {
    const pt = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, capacityPct: 50 } : p)),
    };
    expect(availableOn(pt, 'yasir', '2026-11-12')).toBe(0.5);
  });
});

describe('availability edge cases', () => {
  it('takes half a day on the first day of a half-first leave', () => {
    const half = withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-13', halfFirst: true })]);
    expect(availableOn(half, 'yasir', '2026-11-12')).toBe(0.5);
    expect(availableOn(half, 'yasir', '2026-11-13')).toBe(0);
  });

  it('treats a one-day leave with either or both half flags as half a day, never zero', () => {
    for (const flags of [
      { halfFirst: true, halfLast: false },
      { halfFirst: false, halfLast: true },
      { halfFirst: true, halfLast: true },
    ]) {
      const input = withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-12', ...flags })]);
      expect(leaveOn(input.leaves, { personId: 'yasir', d: '2026-11-12', statuses: ['approved'] })).toBe(0.5);
      expect(availableOn(input, 'yasir', '2026-11-12')).toBe(0.5);
    }
  });

  it('counts a full day over a half day when leave overlaps', () => {
    const input = withLeaves([
      yasirLeave({ id: 'a', from: '2026-11-12', to: '2026-11-12', halfFirst: true }),
      yasirLeave({ id: 'b', from: '2026-11-11', to: '2026-11-13' }),
    ]);
    expect(leaveOn(input.leaves, { personId: 'yasir', d: '2026-11-12', statuses: ['approved'] })).toBe(1);
  });

  it('clamps at 0 for leave on a half holiday', () => {
    const cal = { ...nov2026.calendar, holidays: [{ date: '2026-11-12', name: 'x', half: true }] };
    const halfLeave = {
      ...withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-12', halfFirst: true })]),
      calendar: cal,
    };
    const fullLeave = {
      ...withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-12' })]),
      calendar: cal,
    };
    expect(availableOn(halfLeave, 'yasir', '2026-11-12')).toBe(0);
    expect(availableOn(fullLeave, 'yasir', '2026-11-12')).toBe(0);
    expect(availableOn({ ...nov2026, calendar: cal }, 'yasir', '2026-11-12')).toBe(0.5);
  });

  it('leaves weekends and holidays at 0 and not tentative', () => {
    const input = withLeaves([
      yasirLeave({ id: 'a', from: '2026-11-06', to: '2026-11-09' }), // Fri, Sat, Sun, Deepavali Mon
      yasirLeave({ id: 'p', from: '2026-11-06', to: '2026-11-09', status: 'pending' }),
    ]);
    expect(availableOn(input, 'yasir', '2026-11-07')).toBe(0); // Saturday
    expect(availableOn(input, 'yasir', '2026-11-09')).toBe(0); // Deepavali
    expect(tentativeOn(input, 'yasir', '2026-11-07')).toBe(false);
    expect(tentativeOn(input, 'yasir', '2026-11-09')).toBe(false);
    expect(tentativeOn(input, 'yasir', '2026-11-06')).toBe(true);
  });

  it('ignores rejected leave', () => {
    const input = withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-12', status: 'rejected' })]);
    expect(availableOn(input, 'yasir', '2026-11-12')).toBe(1);
    expect(tentativeOn(input, 'yasir', '2026-11-12')).toBe(false);
  });

  it("ignores other people's leave and days outside the range", () => {
    expect(leaveOn(nov2026.leaves, { personId: 'yasir', d: '2026-11-10', statuses: ['approved'] })).toBe(0);
    expect(leaveOn(nov2026.leaves, { personId: 'shrey', d: '2026-11-09', statuses: ['approved'] })).toBe(0);
    expect(leaveOn(nov2026.leaves, { personId: 'shrey', d: '2026-11-21', statuses: ['approved'] })).toBe(0);
    expect(tentativeOn(nov2026, 'yasir', '2026-11-12')).toBe(false);
  });

  it('throws for an unknown person', () => {
    expect(() => availableOn(nov2026, 'nobody', '2026-11-12')).toThrow(RangeError);
    expect(() => tentativeOn(nov2026, 'nobody', '2026-11-12')).toThrow(RangeError);
  });

  it('keeps availability for an inactive person (filtering is the caller’s job)', () => {
    const input = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, active: false } : p)),
    };
    expect(availableOn(input, 'yasir', '2026-11-12')).toBe(1);
  });

  it('rounds to 2 decimal places without float noise', () => {
    const input = {
      ...withLeaves([yasirLeave({ from: '2026-11-12', to: '2026-11-12', halfFirst: true })]),
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, capacityPct: 70 } : p)),
    };
    expect(availableOn(input, 'yasir', '2026-11-12')).toBe(0.2); // 0.7 − 0.5 is 0.19999999999999996 in floats
    const third = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, capacityPct: 33 } : p)),
    };
    expect(availableOn(third, 'yasir', '2026-11-12')).toBe(0.33);
  });
});
