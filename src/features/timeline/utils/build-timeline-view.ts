import { eachDay, workingDayValue } from '@/engine/calendar';
import { PERCENT } from '@/engine/constants';
import { type ItemHealth } from '@/engine/health';
import { allocationWindow, type DayCell, type LoadGrid } from '@/engine/load';
import { type Period, periodSummary } from '@/engine/period';
import type { EngineInput, ISODate, Person } from '@/engine/types';
import { type IsoMonth, monthOf, monthRange, overlaps } from '@/lib/date-ranges';
import { notFound } from '@/lib/errors';
import { personMeta, type TeamData, workItemMeta } from '@/lib/team-data';
import {
  activePeople,
  findPerson,
  gridCovering,
  healthByItem,
  healthRange,
  initials,
  isOnLeave,
  overloadedPeople,
  personSlug,
} from '@/lib/team-insights';

import type { TimelineDay, TimelineView } from '../types/timeline-view';

const NONE = 0;
const EMPTY_FIGURES = {
  working: 0,
  leave: 0,
  available: 0,
  load: 0,
  free: 0,
  overloadDays: 0,
  utilisation: 0,
};

export interface TimelineQuery {
  /** A person id or slug; the first active person when absent. */
  personId?: string;
  /** `YYYY-MM`; the month of `today` when absent. */
  month?: IsoMonth;
}

function dayKind(input: EngineInput, { d, cell }: { d: ISODate; cell: DayCell }): TimelineDay['kind'] {
  const working = workingDayValue(input.calendar, d);
  const holiday = input.calendar.holidays.some((h) => h.date === d && !h.half);
  if (holiday) return 'holiday';
  if (working === NONE) return 'weekend';
  if (cell.leave > NONE && cell.available === NONE) return 'leave';
  return cell.load > NONE ? 'assigned' : 'free';
}

function days(
  input: EngineInput,
  { grid, person, month }: { grid: LoadGrid; person: Person; month: Period },
) {
  const row = grid.get(person.id);
  return eachDay(month.from, month.to).flatMap((d): TimelineDay[] => {
    const cell = row?.get(d);
    if (!cell) return [];
    return [
      {
        date: d,
        kind: dayKind(input, { d, cell }),
        pct: cell.available > NONE ? Math.round((cell.load / cell.available) * PERCENT) : NONE,
        load: cell.load,
        available: cell.available,
        overloaded: cell.overloaded,
        tentative: cell.tentative,
        isToday: d === input.today,
        holiday: input.calendar.holidays.find((h) => h.date === d)?.name ?? null,
      },
    ];
  });
}

function tasks(
  data: TeamData,
  { person, month, health }: { person: Person; month: Period; health: Map<string, ItemHealth> },
) {
  const { input } = data;
  return input.allocations
    .filter((a) => a.personId === person.id)
    .flatMap((a) => {
      const item = input.workItems.find((w) => w.id === a.workItemId);
      const window = item ? allocationWindow(a, item) : null;
      if (!item || !window || !overlaps({ from: window.start, to: window.end }, month)) return [];
      const itemHealth = health.get(item.id) ?? { health: 'no_dates' as const, reasons: [] };
      return [
        {
          workItemId: item.id,
          externalId: workItemMeta(data, item.id).externalId,
          title: item.title,
          start: window.start,
          end: window.end,
          ...itemHealth,
        },
      ];
    })
    .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
}

function flagOf(input: EngineInput, { personId, overloaded }: { personId: string; overloaded: Set<string> }) {
  if (overloaded.has(personId)) return 'overloaded' as const;
  return isOnLeave(input, personId, input.today) ? ('on_leave' as const) : null;
}

/**
 * The Timeline screen (canvas "Timeline"): the person list, one person's month grid with `NN%` / Leave /
 * Holiday / Free chips, their figures for the month and their tasks tagged by item health.
 * Throws `NOT_FOUND` when `personId` names nobody in the team.
 */
export function buildTimelineView(data: TeamData, query: TimelineQuery = {}): TimelineView {
  const { input } = data;
  const month = query.month ?? monthOf(input.today);
  const range = monthRange(month);
  const people = activePeople(input);
  const selected = query.personId === undefined ? people[0] : findPerson(input, query.personId);
  if (query.personId !== undefined && !selected) throw notFound('Person');
  const grid = gridCovering(input, [range, healthRange(input)]);
  const overloaded = overloadedPeople(grid, range);
  const toPerson = (p: Person) => ({
    id: p.id,
    name: p.name,
    slug: personSlug(p.name),
    initials: initials(p.name),
    role: personMeta(data, p.id).role,
    skills: personMeta(data, p.id).skills,
    flag: flagOf(input, { personId: p.id, overloaded }),
  });
  const base = {
    today: input.today,
    month,
    team: { id: data.team.id, name: data.team.name },
    people: people.map(toPerson),
  };
  if (!selected) return { ...base, person: null, figures: EMPTY_FIGURES, days: [], tasks: [] };
  const [summary] = periodSummary({ ...input, people: [{ ...selected, active: true }] }, range, grid).people;
  const { personId: _personId, ...figures } = summary ?? { personId: selected.id, ...EMPTY_FIGURES };
  return {
    ...base,
    person: toPerson(selected),
    figures,
    days: days(input, { grid, person: selected, month: range }),
    tasks: tasks(data, { person: selected, month: range, health: healthByItem(input, grid) }),
  };
}
