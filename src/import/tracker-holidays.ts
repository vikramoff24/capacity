/** Holidays sheet → holidays. A name or note containing "half" marks a half-day holiday. */
import { readDate } from './dates';
import { problemLog } from './problems';
import type { SheetRow } from './sheet';
import type { ImportProblem, NewHoliday } from './types';

export const HOLIDAYS = {
  sheet: 'Holidays',
  date: 'Holiday Date',
  name: 'Holiday Name',
  notes: 'Notes',
} as const;
export const HOLIDAYS_REQUIRED = [HOLIDAYS.date, HOLIDAYS.name];

export const HALF_DAY_TEXT = /\bhalf\b/i;

export function parseHolidays(rows: SheetRow[]): { holidays: NewHoliday[]; problems: ImportProblem[] } {
  const log = problemLog(HOLIDAYS.sheet);
  const holidays: NewHoliday[] = [];
  for (const r of rows) {
    const name = r.text(HOLIDAYS.name) ?? '';
    const date = readDate(r.value(HOLIDAYS.date));
    if (date.kind === 'empty') {
      log.skip(r.row, 'no_dates', `Holiday "${name}" has no date; it is skipped.`);
      continue;
    }
    if (date.kind === 'invalid') {
      log.skip(r.row, 'bad_dates', `Holiday "${name}" has a date that can't be read; it is skipped.`);
      continue;
    }
    const note = r.text(HOLIDAYS.notes);
    const half = HALF_DAY_TEXT.test(`${name} ${note ?? ''}`);
    holidays.push({ date: date.date, name, half, note, sourceRow: r.row });
  }
  return { holidays, problems: log.problems };
}
