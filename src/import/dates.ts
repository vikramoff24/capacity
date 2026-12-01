/**
 * Spreadsheet dates → `ISODate` with no timezone shift. A cell may hold a JS Date (exceljs reads date
 * cells as UTC midnight, so its UTC parts are the calendar day), an Excel serial number (1900 date
 * system) or text: `2026-11-10`, day-first `10/11/2026` (also `-` or `.`), or `10-Nov-2026` /
 * `10 November 2026`.
 */
import type { ISODate } from '@/engine/types';

import type { Scalar } from './cells';

export type DateCell = { kind: 'date'; date: ISODate } | { kind: 'empty' } | { kind: 'invalid' };
export type DateRange =
  { kind: 'range'; start: ISODate; end: ISODate } | { kind: 'no_dates' } | { kind: 'bad_dates' };

const MS_PER_DAY = 86_400_000;
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_PREFIX = 3;
const ISO_TEXT = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/;
const DAY_FIRST_TEXT = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const MONTH_NAME_TEXT = /^(\d{1,2})[\s-]+([a-z]+)[\s,-]+(\d{4})$/i;

const EMPTY: DateCell = { kind: 'empty' };
const INVALID: DateCell = { kind: 'invalid' };

const pad = (n: number): string => String(n).padStart(2, '0');

/** A real calendar day, or invalid (31/02 is invalid, not 3 March). */
function fromParts(year: number, month: number, day: number): DateCell {
  const d = new Date(Date.UTC(year, month - 1, day));
  const real = d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  return real ? { kind: 'date', date: `${year}-${pad(month)}-${pad(day)}` } : INVALID;
}

const fromUtc = (d: Date): DateCell =>
  Number.isNaN(d.getTime()) ? INVALID : fromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());

const fromSerial = (serial: number): DateCell =>
  serial >= 1 ? fromUtc(new Date(EXCEL_EPOCH_MS + Math.floor(serial) * MS_PER_DAY)) : INVALID;

function fromText(text: string): DateCell {
  const iso = ISO_TEXT.exec(text);
  if (iso) return fromParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dayFirst = DAY_FIRST_TEXT.exec(text);
  if (dayFirst) return fromParts(Number(dayFirst[3]), Number(dayFirst[2]), Number(dayFirst[1]));
  const named = MONTH_NAME_TEXT.exec(text);
  const month = MONTHS.indexOf((named?.[2] ?? '').slice(0, MONTH_PREFIX).toLowerCase());
  return named && month >= 0 ? fromParts(Number(named[3]), month + 1, Number(named[1])) : INVALID;
}

export function readDate(value: Scalar): DateCell {
  if (value instanceof Date) return fromUtc(value);
  if (typeof value === 'number') return fromSerial(value);
  if (typeof value !== 'string') return value === null ? EMPTY : INVALID;
  const text = value.trim();
  return text === '' ? EMPTY : fromText(text);
}

/** Start and end together: unreadable or reversed → `bad_dates`; one or both missing → `no_dates`. */
export function readRange(start: DateCell, end: DateCell): DateRange {
  if (start.kind === 'invalid' || end.kind === 'invalid') return { kind: 'bad_dates' };
  if (start.kind === 'empty' || end.kind === 'empty') return { kind: 'no_dates' };
  return end.date < start.date ? { kind: 'bad_dates' } : { kind: 'range', start: start.date, end: end.date };
}
