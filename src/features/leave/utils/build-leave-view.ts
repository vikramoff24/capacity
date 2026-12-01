import { leaveOn, roundDays } from '@/engine/availability';
import { eachDay, workingDayValue } from '@/engine/calendar';
import { periodSummary } from '@/engine/period';
import type { EngineInput, ISODate, Leave } from '@/engine/types';
import { type IsoMonth, monthOf, monthRange, overlaps } from '@/lib/date-ranges';
import type { TeamData } from '@/lib/team-data';
import { activePeople, personName } from '@/lib/team-insights';

import type { LeaveRow, LeaveView } from '../types/leave-view';

const NONE = 0;

/** Working days a leave record takes: per day the smaller of the working-day value and the leave value. */
function workingDays(input: EngineInput, leave: Leave): number {
  const total = eachDay(leave.from, leave.to).reduce((sum, d) => {
    const value = leaveOn([leave], { personId: leave.personId, d, statuses: [leave.status] });
    return sum + Math.min(workingDayValue(input.calendar, d), value);
  }, NONE);
  return roundDays(total);
}

const toRow = (input: EngineInput, l: Leave): LeaveRow => ({
  id: l.id,
  personId: l.personId,
  name: personName(input, l.personId),
  from: l.from,
  to: l.to,
  halfFirst: l.halfFirst,
  halfLast: l.halfLast,
  type: l.type,
  status: l.status,
  workingDays: workingDays(input, l),
});

function stripDay(input: EngineInput, { d, shown }: { d: ISODate; shown: Leave[] }) {
  return {
    date: d,
    isWorkingDay: workingDayValue(input.calendar, d) > NONE,
    holiday: input.calendar.holidays.find((h) => h.date === d)?.name ?? null,
    away: shown
      .filter((l) => l.from <= d && d <= l.to)
      .map((l) => ({ personId: l.personId, status: l.status })),
  };
}

/** The Leave screen (canvas "Leave & holidays"): month strip, register and holidays for `month`. */
export function buildLeaveView(data: TeamData, month: IsoMonth = monthOf(data.input.today)): LeaveView {
  const { input } = data;
  const range = monthRange(month);
  const active = activePeople(input);
  const ids = new Set(active.map((p) => p.id));
  const shown = input.leaves
    .filter((l) => ids.has(l.personId) && l.status !== 'rejected' && overlaps(l, range))
    .sort(
      (a, b) =>
        a.from.localeCompare(b.from) ||
        personName(input, a.personId).localeCompare(personName(input, b.personId)),
    );
  return {
    today: input.today,
    month,
    team: { id: data.team.id, name: data.team.name },
    leaveDays: periodSummary(input, range).team.leave,
    people: active.map((p) => ({ id: p.id, name: p.name })),
    leaves: shown.map((l) => toRow(input, l)),
    holidays: input.calendar.holidays.filter((h) => h.date >= range.from && h.date <= range.to),
    days: eachDay(range.from, range.to).map((d) => stripDay(input, { d, shown })),
  };
}
