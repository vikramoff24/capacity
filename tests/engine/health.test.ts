import { describe, expect, it } from 'vitest';

import { itemHealth } from '@/engine/health';

import { nov2026 } from '../fixtures/nov-2026';

describe('itemHealth (plan Task 6)', () => {
  it('follows the plan examples', () => {
    expect(itemHealth(nov2026, '80021').health).toBe('overdue'); // ended 4 Nov, Active
    expect(itemHealth(nov2026, '28143')).toEqual({
      health: 'at_risk',
      reasons: expect.arrayContaining(['leave_in_window']),
    });
    expect(itemHealth(nov2026, '87628').reasons).toContain('leave_in_window'); // Vishok 10–11 Nov
    expect(itemHealth(nov2026, '97810').reasons).toContain('overloaded_in_window');
    expect(itemHealth(nov2026, '25982').health).toBe('on_track');
    const nodates = {
      ...nov2026,
      workItems: nov2026.workItems.map((w) => (w.id === '83869' ? { ...w, start: null } : w)),
    };
    expect(itemHealth(nodates, '83869').health).toBe('no_dates');
    const gone = {
      ...nov2026,
      workItems: nov2026.workItems.map((w) => (w.id === '28143' ? { ...w, remainingDays: 2 } : w)),
    };
    expect(itemHealth(gone, '28143').reasons).toContain('no_available_days');
  });
});

describe('itemHealth matches the canvas Work items screen (today 10 Nov)', () => {
  // The canvas shows "Overloaded" as its own chip; the engine gives at_risk + overloaded_in_window.
  it.each([
    ['80021', 'overdue', []],
    ['93338', 'overdue', []],
    ['65988', 'overdue', []],
    ['28143', 'at_risk', ['leave_in_window']],
    ['87628', 'at_risk', ['leave_in_window']],
    ['97810', 'at_risk', ['overloaded_in_window']],
    ['98324', 'at_risk', ['overloaded_in_window']],
    ['82174', 'on_track', []],
    ['25982', 'on_track', []],
    ['83869', 'on_track', []],
    ['101010', 'on_track', []],
    ['100803', 'no_dates', []],
    ['97407', 'no_dates', []],
    ['manual-referral', 'no_dates', []],
  ])('%s is %s %j', (id, health, reasons) => {
    expect(itemHealth(nov2026, id)).toEqual({ health, reasons });
  });
});
