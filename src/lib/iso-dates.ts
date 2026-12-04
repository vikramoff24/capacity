/**
 * Small `YYYY-MM-DD` helpers for client components, with plain UTC arithmetic: `date-ranges.ts` goes through the
 * engine's date-fns parsing, which is too heavy for a page's first-load JS. Same results as `date-ranges.ts`.
 */
import { ISO_DATE_PATTERN } from './iso-patterns';

const MS_PER_DAY = 86_400_000;
const DAYS_PER_WEEK = 7;
const DAYS_AFTER_MONDAY = 6;
const MONDAY_OFFSET = 6;
const ISO_DATE_LENGTH = 10;
const YEAR_END = 4;
const MONTH_START = 5;
const MONTH_END = 7;
const DAY_START = 8;

const utc = (d: string): number =>
  Date.UTC(
    Number(d.slice(0, YEAR_END)),
    Number(d.slice(MONTH_START, MONTH_END)) - 1,
    Number(d.slice(DAY_START, ISO_DATE_LENGTH)),
  );
const iso = (ms: number): string => new Date(ms).toISOString().slice(0, ISO_DATE_LENGTH);

/** `d` plus `days` calendar days. */
export const addIsoDays = (d: string, days: number): string => iso(utc(d) + days * MS_PER_DAY);

/** 0 = Sunday … 6 = Saturday. */
export const isoWeekday = (d: string): number => new Date(utc(d)).getUTCDay();

/** Monday to Sunday of the week holding `d`. */
export function isoWeekOf(d: string): { from: string; to: string } {
  const from = addIsoDays(d, -((isoWeekday(d) + MONDAY_OFFSET) % DAYS_PER_WEEK));
  return { from, to: addIsoDays(from, DAYS_AFTER_MONDAY) };
}

/** First to last day of `month` (`YYYY-MM`). */
export function isoMonthRange(month: string): { from: string; to: string } {
  const year = Number(month.slice(0, YEAR_END));
  const index = Number(month.slice(MONTH_START, MONTH_END));
  return { from: `${month}-01`, to: iso(Date.UTC(year, index, 0)) };
}

/** True when `value` is a real `YYYY-MM-DD` calendar date (rejects e.g. `2026-02-31`). */
export function isIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const year = Number(value.slice(0, YEAR_END));
  const month = Number(value.slice(MONTH_START, MONTH_END));
  const day = Number(value.slice(DAY_START, ISO_DATE_LENGTH));
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
  );
}
