/** A ratio times this is a percentage. */
export const PERCENT = 100;

/** Team locale for every number and date shown to users (docs/engineering-standards.md § 6). */
export const DEFAULT_LOCALE = 'en-IN';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const dayFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const dayWithYearFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayOnlyFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, { day: 'numeric', timeZone: 'UTC' });
const weekdayFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, { weekday: 'short', timeZone: 'UTC' });
const monthNameFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, { month: 'long', timeZone: 'UTC' });
const percentFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, {
  style: 'percent',
  maximumFractionDigits: 0,
});
const daysFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, { maximumFractionDigits: 2 });
const pluralRules = new Intl.PluralRules(DEFAULT_LOCALE);

/**
 * The UTC instant of an ISO date's calendar day. Parses the parts itself: `new Date('2026-11-12')`
 * would be UTC midnight of a string the engine never meant as an instant.
 */
function utcDay(isoDate: string): { date: Date; year: number } {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new RangeError(`Not an ISO date: ${isoDate}`);
  const [, year, month, day] = match.map(Number);
  if (year === undefined || month === undefined || day === undefined) throw new RangeError(isoDate);
  return { date: new Date(Date.UTC(year, month - 1, day)), year };
}

/** Formats an ISO date (`YYYY-MM-DD`) as "12 Nov", or "12 Nov 2027" outside `currentYear`. */
export function formatDay(isoDate: string, currentYear: number): string {
  const { date, year } = utcDay(isoDate);
  return (year === currentYear ? dayFormatter : dayWithYearFormatter).format(date);
}

/** Formats an inclusive range: "10 Nov", "9–15 Nov", "28 Oct – 3 Nov" (year added outside `currentYear`). */
export function formatDayRange({ from, to }: { from: string; to: string }, currentYear: number): string {
  if (from === to) return formatDay(from, currentYear);
  const start = utcDay(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  if (!sameMonth) return `${formatDay(from, currentYear)} – ${formatDay(to, currentYear)}`;
  return `${dayOnlyFormatter.format(start.date)}–${formatDay(to, currentYear)}`;
}

/** The short weekday of an ISO date: "Tue". */
export const formatWeekday = (isoDate: string): string => weekdayFormatter.format(utcDay(isoDate).date);

/** The full name of a `YYYY-MM` month: "November". */
export const formatMonthName = (isoMonth: string): string =>
  monthNameFormatter.format(utcDay(`${isoMonth}-01`).date);

/** Formats a ratio as a whole percentage: 0.614 → "61%". */
export function formatPercent(ratio: number): string {
  return percentFormatter.format(ratio);
}

/** Formats a number of days with its unit: 1 → "1 day", 4 → "4 days", 0.5 → "0.5 days". */
export function formatDays(days: number): string {
  const unit = pluralRules.select(days) === 'one' ? 'day' : 'days';
  return `${daysFormatter.format(days)} ${unit}`;
}
