import { roundDays } from '@/engine/availability';
import { eachDay, workingDayValue } from '@/engine/calendar';
import type { LoadGrid } from '@/engine/load';
import { type Period, periodSummary, type TeamSummary } from '@/engine/period';
import type { EngineInput, ISODate } from '@/engine/types';
import { monthOf, monthRange, NEXT_TWO_WEEKS_DAYS, overlaps, plusDays, weekOf } from '@/lib/date-ranges';
import type { TeamData } from '@/lib/team-data';
import {
  activePeople,
  gridCovering,
  healthByItem,
  healthRange,
  isOnLeave,
  overloadedPeople,
  personName,
} from '@/lib/team-insights';

import type { OverviewParams, OverviewView } from '../types/overview-view';
import { needsAttention } from './needs-attention';

const NONE = 0;

function weekStrip(input: EngineInput, { grid, week }: { grid: LoadGrid; week: Period }) {
  const people = activePeople(input);
  return eachDay(week.from, week.to).map((date) => {
    const cells = people.flatMap((p) => grid.get(p.id)?.get(date) ?? []);
    const holiday = input.calendar.holidays.find((h) => h.date === date);
    return {
      date,
      isToday: date === input.today,
      isWorkingDay: workingDayValue(input.calendar, date) > NONE,
      holiday: holiday?.name ?? null,
      available: roundDays(cells.reduce((sum, c) => sum + c.available, NONE)),
      load: roundDays(cells.reduce((sum, c) => sum + c.load, NONE)),
      peopleOnLeave: cells.filter((c) => c.leave > NONE).length,
    };
  });
}

function awayIn(input: EngineInput, week: Period) {
  const active = new Set(activePeople(input).map((p) => p.id));
  return input.leaves
    .filter((l) => l.status !== 'rejected' && active.has(l.personId) && overlaps(l, week))
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((l) => ({
      leaveId: l.id,
      personId: l.personId,
      name: personName(input, l.personId),
      from: l.from,
      to: l.to,
      type: l.type,
      status: l.status,
    }));
}

/** Team figures without the headcount (the view carries it as `kpis.teamSize`). */
const withoutHeadcount = ({ people: _people, ...figures }: TeamSummary) => figures;

const named = (input: EngineInput, personId: string) => ({ personId, name: personName(input, personId) });

/**
 * "Capacity this week" covers today to the week's last working day (canvas: "10–13 Nov" on Tue 10 Nov);
 * on a day after that (the weekend) it shows the whole week.
 */
function restOfWeek(input: EngineInput, week: Period): Period {
  const working = eachDay(week.from, week.to).filter((d) => workingDayValue(input.calendar, d) > NONE);
  const last = working.at(-1);
  if (last === undefined || input.today > last || input.today < week.from) return week;
  return { from: input.today, to: last };
}

/** The Overview screen (canvas "Overview"): KPIs, free time, load, capacity, attention list, away, week. */
export function buildOverviewView(data: TeamData, params: Pick<OverviewParams, 'week'> = {}): OverviewView {
  const { input } = data;
  const today: ISODate = input.today;
  const currentWeek = weekOf(today);
  const week = params.week ? weekOf(params.week) : currentWeek;
  const month = monthRange(monthOf(today));
  const twoWeeks = { from: today, to: plusDays(today, NEXT_TWO_WEEKS_DAYS - 1) };
  const grid = gridCovering(input, [currentWeek, week, month, twoWeeks, healthRange(input)]);
  const monthFigures = periodSummary(input, month, grid);
  const capacityRange = restOfWeek(input, week);
  const capacityFigures = periodSummary(input, capacityRange, grid);
  const free = periodSummary(input, twoWeeks, grid);
  const attention = needsAttention(data, { health: healthByItem(input, grid), grid });
  const people = activePeople(input);
  const overloaded = overloadedPeople(grid, currentWeek);
  const todayIsWorkingDay = workingDayValue(input.calendar, today) > NONE;
  const todayHoliday = input.calendar.holidays.find((h) => h.date === today)?.name ?? null;
  return {
    today,
    todayIsWorkingDay,
    todayHoliday,
    team: { id: data.team.id, name: data.team.name },
    kpis: {
      teamSize: people.length,
      onLeaveToday: people.filter((p) => isOnLeave(input, p.id, today)).length,
      overloadedThisWeek: people.filter((p) => overloaded.has(p.id)).length,
      needAttention: attention.length,
    },
    freeNextTwoWeeks: {
      ...twoWeeks,
      people: free.people
        .map((p) => ({ ...named(input, p.personId), free: p.free }))
        .sort((a, b) => b.free - a.free),
    },
    teamLoad: {
      month: monthOf(today),
      utilisation: monthFigures.team.utilisation,
      figures: withoutHeadcount(monthFigures.team),
      people: monthFigures.people.map((p) => ({
        ...named(input, p.personId),
        utilisation: p.utilisation,
        load: p.load,
        available: p.available,
      })),
    },
    capacityThisWeek: { ...withoutHeadcount(capacityFigures.team), ...capacityRange },
    needsAttention: attention,
    awayThisWeek: awayIn(input, week),
    week: weekStrip(input, { grid, week }),
  };
}
