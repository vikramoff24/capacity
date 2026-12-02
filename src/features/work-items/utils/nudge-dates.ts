import { addDays } from 'date-fns';

import { parseISODate, toISODate, workingDayValue } from '@/engine/calendar';
import type { ISODate, TeamCalendar } from '@/engine/types';

/** How far to look for a working day before giving up (a team with no working days at all). */
const MAX_LOOKAHEAD_DAYS = 31;
const NONE = 0;

export type NudgeStep = 1 | -1;

export interface DateWindow {
  start: ISODate;
  end: ISODate;
}

/** The next (`step` 1) or previous (`step` -1) working day after `d`; the next calendar day if none is found. */
export function shiftWorkingDay(calendar: TeamCalendar, d: ISODate, step: NudgeStep): ISODate {
  const from = parseISODate(d);
  for (let offset = 1; offset <= MAX_LOOKAHEAD_DAYS; offset += 1) {
    const candidate = toISODate(addDays(from, offset * step));
    if (workingDayValue(calendar, candidate) > NONE) return candidate;
  }
  return toISODate(addDays(from, step));
}

/** The ‹ › nudge of the Work items panel: both ends moved one working day earlier or later. */
export function nudgeWindow(
  calendar: TeamCalendar,
  { start, end }: DateWindow,
): { earlier: DateWindow; later: DateWindow } {
  const shift = (step: NudgeStep) => ({
    start: shiftWorkingDay(calendar, start, step),
    end: shiftWorkingDay(calendar, end, step),
  });
  return { earlier: shift(-1), later: shift(1) };
}
