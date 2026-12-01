import { addDays, format, isValid, parse } from 'date-fns';

import { FULL_DAY, HALF_DAY, NO_DAY } from './constants';
import type { ISODate, TeamCalendar } from './types';

const ISO_FORMAT = 'yyyy-MM-dd';
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Any fixed reference date; `parse` only uses it to fill missing fields. */
const REFERENCE_DATE = new Date(2000, 0, 1);

/**
 * Parses `YYYY-MM-DD` as a local calendar date (never `new Date('2026-11-09')`, which is UTC).
 * Throws a RangeError for anything else, including impossible dates such as 30 Feb.
 */
export function parseISODate(d: ISODate): Date {
  const date = parse(d, ISO_FORMAT, REFERENCE_DATE);
  if (!ISO_PATTERN.test(d) || !isValid(date)) throw new RangeError(`Not an ISO date: ${d}`);
  return date;
}

/** Formats a local date as `YYYY-MM-DD`. */
export function toISODate(date: Date): ISODate {
  return format(date, ISO_FORMAT);
}

/** Every day from `from` to `to`, inclusive; `[]` when `from` is after `to`. */
export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const days: ISODate[] = [];
  const end = parseISODate(to);
  for (let day = parseISODate(from); day <= end; day = addDays(day, 1)) days.push(toISODate(day));
  return days;
}

/** 1 on a working day, 0.5 on a half holiday, 0 on a weekend or full holiday. */
export function workingDayValue(cal: TeamCalendar, d: ISODate): 0 | 0.5 | 1 {
  if (!cal.workingWeekdays.includes(parseISODate(d).getDay())) return NO_DAY;
  const holiday = cal.holidays.find((h) => h.date === d);
  if (!holiday) return FULL_DAY;
  return holiday.half ? HALF_DAY : NO_DAY;
}

/** Sum of working-day values from `from` to `to`, inclusive; 0 when `from` is after `to`. */
export function workingDaysBetween(cal: TeamCalendar, from: ISODate, to: ISODate): number {
  return eachDay(from, to).reduce((sum, d) => sum + workingDayValue(cal, d), 0);
}
