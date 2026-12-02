import type { TimelineDay, TimelineView } from '../types/timeline-view';

/** Pure helpers for the Timeline screen (no React): grid layout, chips and words for each day. */

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
/** `getUTCDay()` of a Sunday; the grid starts on Monday (canvas). */
const SUNDAY = 0;

export type ChipTone = 'assigned' | 'over' | 'leave' | 'holiday' | 'free';

export interface DayChip {
  label: string;
  tone: ChipTone;
}

export interface GridCell {
  key: string;
  day: TimelineDay | null;
}

type TimelineTask = TimelineView['tasks'][number];

/** Monday-based column (0 = Monday … 6 = Sunday) of an ISO date. */
function mondayColumn(isoDate: string): number {
  const weekday = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return weekday === SUNDAY ? DAYS_PER_WEEK - 1 : weekday - 1;
}

/** The month's days laid out Monday to Sunday, with blank cells before the 1st and after the last day. */
export function monthCells(days: TimelineDay[]): GridCell[] {
  const [first] = days;
  if (!first) return [];
  const lead = Array.from({ length: mondayColumn(first.date) }, (_, i) => ({ key: `lead-${i}`, day: null }));
  const cells: GridCell[] = [...lead, ...days.map((d) => ({ key: d.date, day: d }))];
  const trail = (DAYS_PER_WEEK - (cells.length % DAYS_PER_WEEK)) % DAYS_PER_WEEK;
  return [...cells, ...Array.from({ length: trail }, (_, i) => ({ key: `trail-${i}`, day: null }))];
}

/** The chip in a day's cell (canvas): `NN%`, Leave, Holiday or Free; none on weekends. */
export function dayChip(day: TimelineDay): DayChip | null {
  switch (day.kind) {
    case 'weekend':
      return null;
    case 'holiday':
      return { label: 'Holiday', tone: 'holiday' };
    case 'leave':
      return { label: 'Leave', tone: 'leave' };
    case 'free':
      return { label: 'Free', tone: 'free' };
    case 'assigned':
      return { label: `${day.pct}%`, tone: day.overloaded ? 'over' : 'assigned' };
  }
}

const PENDING = ' · leave pending';

/** The day in words, for the picked-day panel and screen readers. */
export function dayStatus(day: TimelineDay): string {
  const pending = day.tentative ? PENDING : '';
  switch (day.kind) {
    case 'weekend':
      return 'Weekend';
    case 'holiday':
      return day.holiday ? `Holiday · ${day.holiday}` : 'Holiday';
    case 'leave':
      return 'On leave';
    case 'free':
      return `Free${pending}`;
    case 'assigned':
      return `${day.pct}% booked${day.overloaded ? ' · over capacity' : ''}${pending}`;
  }
}

/** The `YYYY-MM` month `step` months away. */
export function shiftMonth(month: string, step: number): string {
  const [year = 0, mon = 1] = month.split('-').map(Number);
  const index = year * MONTHS_PER_YEAR + (mon - 1) + step;
  const nextYear = Math.floor(index / MONTHS_PER_YEAR);
  const nextMonth = (index % MONTHS_PER_YEAR) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

/** The person's tasks whose dates cover `isoDate`. */
export const tasksOn = (tasks: TimelineTask[], isoDate: string): TimelineTask[] =>
  tasks.filter((t) => t.start !== null && t.end !== null && t.start <= isoDate && isoDate <= t.end);
