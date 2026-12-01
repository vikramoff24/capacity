import { addDays } from 'date-fns';

import { parseISODate, toISODate } from '@/engine/calendar';
import type { ISODate } from '@/engine/types';
import { env } from '@/env';
import { isMockMode, MOCK_TODAY } from '@/mocks/mode';

/** The date that overrides the clock: `APP_TODAY`, or 10 Nov 2026 in mock mode; `undefined` to use the clock. */
export function configuredToday(): ISODate | undefined {
  return env.APP_TODAY ?? (isMockMode() ? MOCK_TODAY : undefined);
}

export interface TodayOptions {
  /** The clock; defaults to now. */
  now?: Date;
  /** Overrides the clock (demo and e2e); defaults to `configuredToday()`. */
  appToday?: string;
}

/**
 * Today's date in `timezone` (an IANA name such as `Asia/Kolkata`), or `APP_TODAY` when set.
 * The only place the server turns the clock into a working-day `ISODate` (engineering standards § 1).
 */
export function getToday(
  timezone: string,
  { now = new Date(), appToday = configuredToday() }: TodayOptions = {},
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
