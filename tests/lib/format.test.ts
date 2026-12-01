import { describe, expect, it } from 'vitest';

import {
  formatDay,
  formatDayRange,
  formatDays,
  formatMonthName,
  formatPercent,
  formatWeekday,
} from '@/lib/format';

describe('format', () => {
  it('formats a day in the current year without the year', () => {
    expect(formatDay('2026-11-12', 2026)).toBe('12 Nov');
  });

  it('adds the year outside the current year', () => {
    expect(formatDay('2027-11-12', 2026)).toBe('12 Nov 2027');
  });

  it('never shifts the calendar day by timezone', () => {
    expect(formatDay('2026-01-01', 2026)).toBe('1 Jan');
  });

  it('rejects a value that is not an ISO date', () => {
    expect(() => formatDay('12/11/2026', 2026)).toThrow(RangeError);
  });

  it('formats a ratio as a whole percentage', () => {
    expect(formatPercent(0.614)).toBe('61%');
  });

  it('formats days with a unit', () => {
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(4)).toBe('4 days');
    expect(formatDays(0.5)).toBe('0.5 days');
  });

  it('formats a day range, sharing the month when it can', () => {
    expect(formatDayRange({ from: '2026-11-09', to: '2026-11-15' }, 2026)).toBe('9–15 Nov');
    expect(formatDayRange({ from: '2026-11-10', to: '2026-11-10' }, 2026)).toBe('10 Nov');
    expect(formatDayRange({ from: '2026-10-28', to: '2026-11-03' }, 2026)).toBe('28 Oct – 3 Nov');
    expect(formatDayRange({ from: '2027-01-04', to: '2027-01-08' }, 2026)).toBe('4–8 Jan 2027');
  });

  it('formats the weekday and the month name of an ISO date', () => {
    expect(formatWeekday('2026-11-10')).toBe('Tue');
    expect(formatMonthName('2026-11')).toBe('November');
  });
});
