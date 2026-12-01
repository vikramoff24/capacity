import { addDays } from 'date-fns';

import { parseISODate, toISODate } from '@/engine/calendar';
import type { ISODate } from '@/engine/types';
import { env } from '@/env';

export interface TodayOptions {
  /** The clock; defaults to now. */
  now?: Date;
  /** Overrides the clock (demo and e2e); defaults to the `APP_TODAY` env var. */
  appToday?: string;
}

/**
 * Today's date in `timezone` (an IANA name such as `Asia/Kolkata`), or `APP_TODAY` when set.
 * The only place the server turns the clock into a working-day `ISODate` (engineering standards § 1).
 */
export function getToday(
  timezone: string,
  { now = new Date(), appToday = env.APP_TODAY }: TodayOptions = {},
): ISODate {
  if (appToday) return appToday;
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** The calendar day before `d`. */
export function previousDay(d: ISODate): ISODate {
  return toISODate(addDays(parseISODate(d), -1));
}
