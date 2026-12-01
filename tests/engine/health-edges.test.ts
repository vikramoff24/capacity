/** Edge cases of item health settled in Task 6 (see docs/progress/status.md). */
import { describe, expect, it } from 'vitest';

import { itemHealth } from '@/engine/health';
import { loadGrid } from '@/engine/load';
import type { EngineInput, Leave } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';
import { allocation, item, withAllocation, withItem } from './load-helpers';

const at = (input: EngineInput, today: string): EngineInput => ({ ...input, today });

const withLeave = (input: EngineInput, patch: Partial<Leave>): EngineInput => ({
  ...input,
  leaves: [
    ...input.leaves,
    {
      id: 'l-extra',
      personId: 'yasir',
      from: '2026-11-18',
      to: '2026-11-18',
      halfFirst: false,
      halfLast: false,
      type: 'Annual',
      status: 'approved',
      ...patch,
    },
  ],
});

/** A one-item input: item `w` (in progress, 16–20 Nov) on the given allocations. */
const solo = (patch: Parameters<typeof item>[0], allocations = [allocation()]): EngineInput => ({
  ...nov2026,
  workItems: [item({ start: '2026-11-16', end: '2026-11-20', ...patch })],
  allocations,
});

describe('not_started_near_end', () => {
  // 98324 is not started and ends Fri 13 Nov. "Within 2" counts working days after today up to
  // and including the end day: on 10 Nov that is 11, 12, 13 = 3 (no); on 11 Nov it is 2 (yes).
  const notOverloaded = withItem('97810', { stateCategory: 'done' });

  it('is not raised three working days before the end', () => {
    expect(itemHealth(at(notOverloaded, '2026-11-10'), '98324')).toEqual({ health: 'on_track', reasons: [] });
  });

  it('is raised two working days before the end, and on the end day', () => {
    for (const today of ['2026-11-11', '2026-11-12', '2026-11-13']) {
      expect(itemHealth(at(notOverloaded, today), '98324').reasons).toEqual(['not_started_near_end']);
    }
  });

  it('counts working days with the calendar, skipping the weekend', () => {
    // 83869 ends Mon 16 Nov: on Thu 12 Nov the working days left are 13 and 16 = 2.
    expect(itemHealth(at(nov2026, '2026-11-11'), '83869').reasons).toEqual([]);
    expect(itemHealth(at(nov2026, '2026-11-12'), '83869').reasons).toEqual(['not_started_near_end']);
  });

  it('is not raised once the item is in progress', () => {
    const started = withItem('98324', { stateCategory: 'in_progress' });
    expect(itemHealth(at(started, '2026-11-12'), '98324').reasons).not.toContain('not_started_near_end');
  });
});

describe('leave_in_window', () => {
  it('ignores leave that is already in the past', () => {
    // Vishok's leave is 10–11 Nov; from 12 Nov on it no longer threatens 87628.
    expect(itemHealth(at(nov2026, '2026-11-12'), '87628')).toEqual({ health: 'on_track', reasons: [] });
  });

  it('counts pending leave, not rejected leave', () => {
    expect(itemHealth(withLeave(nov2026, { status: 'pending' }), '101010').reasons).toEqual([
      'leave_in_window',
    ]);
    expect(itemHealth(withLeave(nov2026, { status: 'rejected' }), '101010').reasons).toEqual([]);
  });

  it('ignores leave on a weekend or holiday inside the window', () => {
    const input = withLeave(solo({}, [allocation()]), { from: '2026-11-21', to: '2026-11-22' });
    const longer = { ...input, workItems: [item({ start: '2026-11-16', end: '2026-11-23' })] };
    expect(itemHealth(longer, 'w').reasons).toEqual([]);
  });

  it('ignores leave outside the window', () => {
    expect(
      itemHealth(withLeave(nov2026, { from: '2026-11-20', to: '2026-11-20' }), '101010').reasons,
    ).toEqual([]);
  });
});

describe('allocation windows', () => {
  it('checks each allocation over its own window', () => {
    // 25982 ends 13 Nov, but Yasir's allocation runs to 18 Nov, which is a leave day.
    const input = withLeave(withAllocation('25982', { end: '2026-11-18' }), {});
    expect(itemHealth(input, '25982').reasons).toContain('leave_in_window');
  });

  it('is not no_dates when an allocation has its own valid dates', () => {
    const input = solo({ start: null, end: null }, [allocation({ start: '2026-11-16', end: '2026-11-17' })]);
    expect(itemHealth(input, 'w')).toEqual({ health: 'on_track', reasons: [] });
  });

  it('is overdue when that allocation window ended before today', () => {
    const input = solo({ start: null, end: null }, [allocation({ start: '2026-11-02', end: '2026-11-03' })]);
    expect(itemHealth(input, 'w')).toEqual({ health: 'overdue', reasons: [] });
  });

  it('is no_dates when the item end is before its start', () => {
    expect(itemHealth(withItem('83869', { start: '2026-11-20', end: '2026-11-16' }), '83869')).toEqual({
      health: 'no_dates',
      reasons: [],
    });
  });

  it('ignores allocations to unknown people and with invalid windows', () => {
    const input = solo({}, [
      allocation({ personId: 'nobody' }),
      allocation({ id: 'b', start: '2026-11-20', end: '2026-11-17' }),
    ]);
    expect(itemHealth(input, 'w')).toEqual({ health: 'on_track', reasons: [] });
  });
});

describe('effort against capacity', () => {
  // Yasir has 5 available days 16–20 Nov.
  it('is fine when remaining effort equals the available days left (rate 1)', () => {
    expect(itemHealth(solo({ remainingDays: 5 }), 'w').reasons).toEqual([]);
  });

  // More effort than days left means a rate above 1, so the load grid also overloads the person.
  const EXCEEDS = ['overloaded_in_window', 'effort_exceeds_capacity'];

  it('raises effort_exceeds_capacity when it is more', () => {
    expect(itemHealth(solo({ remainingDays: 5.5 }), 'w').reasons).toEqual(EXCEEDS);
  });

  it('falls back to the estimate when remaining is not set', () => {
    expect(itemHealth(solo({ estimateDays: 6 }), 'w').reasons).toEqual(EXCEEDS);
    expect(itemHealth(solo({ estimateDays: 6, remainingDays: 2 }), 'w').reasons).toEqual([]);
  });

  it('uses only the days left from today', () => {
    // Window 2–20 Nov seen from 18 Nov: 18, 19, 20 = 3 days left.
    const input = at(solo({ start: '2026-11-02', remainingDays: 4 }), '2026-11-18');
    expect(itemHealth(input, 'w').reasons).toEqual(EXCEEDS);
  });

  it('shares effort across assignees, as the load grid does', () => {
    const two = [allocation(), allocation({ id: 'b', personId: 'vaibhav' })];
    expect(itemHealth(solo({ remainingDays: 10 }, two), 'w').reasons).toEqual([]);
    expect(itemHealth(solo({ remainingDays: 10.5 }, two), 'w').reasons).toEqual(EXCEEDS);
  });

  it('counts a pinned assignee at their pinned share (pinned load does not grow with effort)', () => {
    const pinned = [allocation({ pinnedPct: 50 })];
    expect(itemHealth(solo({ remainingDays: 2.5 }, pinned), 'w').reasons).toEqual([]);
    expect(itemHealth(solo({ remainingDays: 3 }, pinned), 'w').reasons).toEqual(['effort_exceeds_capacity']);
  });

  it('gives no_available_days, not both, when nobody has a day left', () => {
    const shrey = [allocation({ personId: 'shrey' })];
    const input = solo({ start: '2026-11-12', end: '2026-11-13', remainingDays: 1 }, shrey);
    expect(itemHealth(input, 'w').reasons).toEqual(['leave_in_window', 'no_available_days']);
  });

  it('gives no_available_days for a dated item with effort and nobody allocated', () => {
    expect(itemHealth(solo({ remainingDays: 1 }, []), 'w')).toEqual({
      health: 'at_risk',
      reasons: ['no_available_days'],
    });
  });

  it('raises nothing when no effort is left', () => {
    expect(itemHealth(withItem('28143', { remainingDays: 0 }), '28143').reasons).toEqual(['leave_in_window']);
  });
});

describe('reasons and states', () => {
  it('lists reasons once each, in a fixed order', () => {
    // Not started, ends 12 Nov (2 working days), Aditiya overloaded, Shrey on leave, 5 days of
    // work over Aditiya's 3 days (10–12): every reason but no_available_days.
    const input: EngineInput = {
      ...nov2026,
      workItems: [
        ...nov2026.workItems,
        item({ start: '2026-11-10', end: '2026-11-12', stateCategory: 'not_started', remainingDays: 5 }),
      ],
      allocations: [
        ...nov2026.allocations,
        allocation({ personId: 'aditiya' }),
        allocation({ id: 'b', personId: 'shrey' }),
        allocation({ id: 'c', personId: 'shrey' }),
      ],
    };
    expect(itemHealth(input, 'w').reasons).toEqual([
      'not_started_near_end',
      'leave_in_window',
      'overloaded_in_window',
      'effort_exceeds_capacity',
    ]);
  });

  it('gives no reasons for an overdue item', () => {
    expect(itemHealth(withItem('80021', { remainingDays: 3 }), '80021')).toEqual({
      health: 'overdue',
      reasons: [],
    });
  });

  it('treats done and removed items as on track with no reasons', () => {
    for (const stateCategory of ['done', 'removed'] as const) {
      expect(itemHealth(withItem('80021', { stateCategory }), '80021')).toEqual({
        health: 'on_track',
        reasons: [],
      });
      expect(itemHealth(withItem('28143', { stateCategory }), '28143')).toEqual({
        health: 'on_track',
        reasons: [],
      });
    }
  });

  it('is not overdue on its end day', () => {
    expect(itemHealth(at(nov2026, '2026-11-13'), '25982').health).toBe('on_track');
    expect(itemHealth(at(nov2026, '2026-11-16'), '25982').health).toBe('overdue');
  });

  it('throws a RangeError for an unknown work item', () => {
    expect(() => itemHealth(nov2026, 'nope')).toThrow(RangeError);
  });
});

describe('precomputed grid', () => {
  it('reuses the grid it is given', () => {
    // A grid where 98324 is done has no overload, so 97810 looks fine with it.
    const grid = loadGrid(withItem('98324', { stateCategory: 'done' }), '2026-11-01', '2026-11-30');
    expect(itemHealth(nov2026, '97810', grid).reasons).toEqual([]);
  });

  it('computes the days a partial grid does not cover', () => {
    const grid = loadGrid(nov2026, '2026-11-10', '2026-11-11');
    expect(itemHealth(nov2026, '97810', grid).reasons).toEqual(['overloaded_in_window']);
  });
});
