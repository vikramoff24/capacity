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
const percentFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, {
  style: 'percent',
  maximumFractionDigits: 0,
});
const daysFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, { maximumFractionDigits: 2 });
const pluralRules = new Intl.PluralRules(DEFAULT_LOCALE);

/**
 * Formats an ISO date (`YYYY-MM-DD`) as "12 Nov", or "12 Nov 2027" outside `currentYear`.
 * Parses the parts itself: `new Date('2026-11-12')` would be UTC midnight, not a calendar day.
 */
export function formatDay(isoDate: string, currentYear: number): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new RangeError(`Not an ISO date: ${isoDate}`);
  const [, year, month, day] = match.map(Number);
  if (year === undefined || month === undefined || day === undefined) throw new RangeError(isoDate);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (year === currentYear ? dayFormatter : dayWithYearFormatter).format(date);
}

/** Formats a ratio as a whole percentage: 0.614 → "61%". */
export function formatPercent(ratio: number): string {
  return percentFormatter.format(ratio);
}

/** Formats a number of days with its unit: 1 → "1 day", 4 → "4 days", 0.5 → "0.5 days". */
export function formatDays(days: number): string {
  const unit = pluralRules.select(days) === 'one' ? 'day' : 'days';
  return `${daysFormatter.format(days)} ${unit}`;
}
