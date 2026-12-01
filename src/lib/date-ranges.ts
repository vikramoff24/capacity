import { addDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';

import { parseISODate, toISODate } from '@/engine/calendar';
import type { Period } from '@/engine/period';
import type { ISODate } from '@/engine/types';

/** A month as `YYYY-MM`. */
export type IsoMonth = string;

const MONDAY = 1;
/** "Free next 2 weeks" on the Overview: today and the 13 days after it. */
export const NEXT_TWO_WEEKS_DAYS = 14;

/** Monday to Sunday of the week holding `d`. */
export function weekOf(d: ISODate): Period {
  const date = parseISODate(d);
  return {
    from: toISODate(startOfWeek(date, { weekStartsOn: MONDAY })),
    to: toISODate(endOfWeek(date, { weekStartsOn: MONDAY })),
  };
}

/** First to last day of `month` (`YYYY-MM`). */
export function monthRange(month: IsoMonth): Period {
  const date = parseISODate(`${month}-01`);
  return { from: toISODate(startOfMonth(date)), to: toISODate(endOfMonth(date)) };
}

/** The `YYYY-MM` month a date falls in. */
export const monthOf = (d: ISODate): IsoMonth => d.slice(0, 7);

/** `d` plus `days` calendar days. */
export const plusDays = (d: ISODate, days: number): ISODate => toISODate(addDays(parseISODate(d), days));

/** True when the two inclusive ranges share at least one day. */
export const overlaps = (a: Period, b: Period): boolean => a.from <= b.to && b.from <= a.to;
