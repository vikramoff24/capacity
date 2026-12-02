import { formatDay, formatDays, formatMonthName } from '@/lib/format';
import { addIsoDays, isoWeekOf } from '@/lib/iso-dates';

import { LEAVE_COPY } from '../constants/leave-copy';
import type { LeaveImpact, LeaveRow, LeaveView } from '../types/leave-view';

const COPY = LEAVE_COPY.form;
const YEAR_DIGITS = 4;
const MONTHS_IN_YEAR = 12;
/** The phone strip shows Monday to Friday. */
const WORKDAYS_SHOWN = 5;

/** "November 2026" for `2026-11`. */
export const monthTitle = (month: string): string =>
  `${formatMonthName(month)} ${month.slice(0, YEAR_DIGITS)}`;

/** The month before or after `month` (`YYYY-MM`). */
export function shiftMonth(month: string, step: number): string {
  const year = Number(month.slice(0, YEAR_DIGITS));
  const index = Number(month.slice(YEAR_DIGITS + 1)) - 1 + step;
  const nextYear = year + Math.floor(index / MONTHS_IN_YEAR);
  const nextMonth = ((index % MONTHS_IN_YEAR) + MONTHS_IN_YEAR) % MONTHS_IN_YEAR;
  return `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
}

/** The impact line under the Add leave form (canvas: "Vishok · 2 working days. Affects: 87628 (ends 24 Nov) — at risk."). */
export function impactText(
  { name, status }: { name: string; status: 'approved' | 'pending' },
  impact: LeaveImpact,
  year: number,
): string {
  const items = impact.affected.map((a) =>
    COPY.affectsItem(
      a.label,
      formatDay(a.end, year),
      a.health === 'at_risk' ? COPY.atRisk : a.health === 'overdue' ? COPY.overdue : '',
    ),
  );
  const affects = items.length === 0 ? COPY.noTasks : `${items.join(', ')}.`;
  const days = `${formatDays(impact.workingDays).replace('day', 'working day')}`;
  const line = COPY.impact(name, days, affects);
  return status === 'pending' ? `${line}${COPY.tentative}` : line;
}

export type StripCellKind = 'free' | 'weekend' | 'holiday' | 'annual' | 'sick' | 'pending';

export interface StripCell {
  date: string;
  kind: StripCellKind;
  /** The cell's tooltip and screen-reader text: "12 Nov · Annual (approved)". */
  label: string;
  isToday: boolean;
}

/** The kind of leave a register row is, for its colour: sick leave is orange, pending is dashed. */
export function leaveKind(row: Pick<LeaveRow, 'type' | 'status'>): StripCellKind {
  if (row.status === 'pending') return 'pending';
  return row.type.toLowerCase().includes('sick') ? 'sick' : 'annual';
}

/** One row of "Who's away": a cell per day of the month for `personId`. */
export function stripCells(view: LeaveView, personId: string): StripCell[] {
  const year = Number(view.month.slice(0, YEAR_DIGITS));
  return view.days.map((day) => {
    const base = { date: day.date, isToday: day.date === view.today };
    const dayLabel = formatDay(day.date, year);
    if (day.holiday !== null) return { ...base, kind: 'holiday', label: `${dayLabel} · ${day.holiday}` };
    if (!day.isWorkingDay)
      return { ...base, kind: 'weekend', label: `${dayLabel} · ${LEAVE_COPY.strip.weekend}` };
    const leave = view.leaves.find((l) => l.personId === personId && l.from <= day.date && day.date <= l.to);
    if (!leave) return { ...base, kind: 'free', label: dayLabel };
    const status = LEAVE_COPY.register.status[leave.status].toLowerCase();
    return { ...base, kind: leaveKind(leave), label: `${dayLabel} · ${leave.type} (${status})` };
  });
}

/** The Monday-to-Friday dates of the week holding `today` that are in `view`'s month (the phone strip). */
export function phoneWeek(view: LeaveView): Set<string> {
  const inMonth = new Set(view.days.map((d) => d.date));
  const anchor = inMonth.has(view.today) ? view.today : (view.days[0]?.date ?? view.today);
  const monday = isoWeekOf(anchor).from;
  const week = Array.from({ length: WORKDAYS_SHOWN }, (_, i) => addIsoDays(monday, i));
  return new Set(week.filter((d) => inMonth.has(d)));
}
