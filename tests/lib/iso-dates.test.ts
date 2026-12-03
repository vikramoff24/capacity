/** The light client-side date helpers give the same answers as `date-ranges.ts`. */
import { describe, expect, it } from 'vitest';

import { monthRange, plusDays, weekOf } from '@/lib/date-ranges';
import { addIsoDays, isIsoCalendarDate, isoMonthRange, isoWeekday, isoWeekOf } from '@/lib/iso-dates';

const DAYS = ['2026-11-10', '2026-11-01', '2026-11-15', '2026-12-31', '2024-02-29', '2027-01-04'];

describe('iso-dates', () => {
  it.each(DAYS)('matches date-ranges for %s', (d) => {
    expect(isoWeekOf(d)).toEqual(weekOf(d));
    expect(addIsoDays(d, 3)).toBe(plusDays(d, 3));
    expect(addIsoDays(d, -40)).toBe(plusDays(d, -40));
    expect(isoMonthRange(d.slice(0, 7))).toEqual(monthRange(d.slice(0, 7)));
  });

  it('knows the weekday', () => {
    expect(isoWeekday('2026-11-10')).toBe(2);
    expect(isoWeekday('2026-11-15')).toBe(0);
  });

  it('validates real calendar dates', () => {
    expect(isIsoCalendarDate('2026-11-10')).toBe(true);
    expect(isIsoCalendarDate('2024-02-29')).toBe(true);
    expect(isIsoCalendarDate('2026-02-29')).toBe(false);
    expect(isIsoCalendarDate('2026-02-31')).toBe(false);
    expect(isIsoCalendarDate('not-a-date')).toBe(false);
  });
});
