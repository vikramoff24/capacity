import { allocationWindow, COUNTED_STATES } from '@/engine/load';
import { type Period, periodSummary } from '@/engine/period';
import type { EngineInput, Person } from '@/engine/types';
import { weekOf } from '@/lib/date-ranges';
import { personMeta, type TeamData, workItemMeta } from '@/lib/team-data';
import { gridCovering, initials, isOnLeave, overloadedPeople, personSlug } from '@/lib/team-insights';

import type { PeopleView, PersonRow, PersonStatus } from '../types/people-view';

const NONE = 0;

interface WeekFigures {
  load: number;
  utilisation: number;
}

/** Items the person is working on today: counted state, and today inside the allocation's window. */
function currentTasks(data: TeamData, personId: string): PersonRow['currentTasks'] {
  const { input } = data;
  return input.allocations
    .filter((a) => a.personId === personId)
    .flatMap((a) => {
      const item = input.workItems.find((w) => w.id === a.workItemId);
      const window = item ? allocationWindow(a, item) : null;
      if (!item || !window || !COUNTED_STATES.includes(item.stateCategory)) return [];
      if (window.start > input.today || window.end < input.today) return [];
      return [{ workItemId: item.id, externalId: workItemMeta(data, item.id).externalId, title: item.title }];
    });
}

function statusOf(
  input: EngineInput,
  { person, week, overloaded }: { person: Person; week: WeekFigures | undefined; overloaded: Set<string> },
): PersonStatus {
  if (!person.active) return 'inactive';
  if (isOnLeave(input, person.id, input.today)) return 'on_leave';
  if (overloaded.has(person.id)) return 'overloaded';
  return (week?.load ?? NONE) > NONE ? 'busy' : 'free';
}

function counts(rows: PersonRow[]): PeopleView['counts'] {
  const count = (status: PersonStatus) => rows.filter((r) => r.status === status).length;
  return {
    all: rows.filter((r) => r.isActive).length,
    busy: count('busy'),
    onLeave: count('on_leave'),
    overloaded: count('overloaded'),
  };
}

/** The People screen (canvas "People"): one row per person with this week's load, current tasks and status. */
export function buildPeopleView(data: TeamData): PeopleView {
  const { input } = data;
  const week: Period = weekOf(input.today);
  const grid = gridCovering(input, [week]);
  const figures = new Map(periodSummary(input, week, grid).people.map((p) => [p.personId, p]));
  const overloaded = overloadedPeople(grid, week);
  const rows = input.people.map((person): PersonRow => {
    const meta = personMeta(data, person.id);
    const weekFigures = figures.get(person.id);
    return {
      id: person.id,
      name: person.name,
      slug: personSlug(person.name),
      initials: initials(person.name),
      email: meta.email,
      role: meta.role,
      skills: meta.skills,
      capacityPct: person.capacityPct,
      isActive: person.active,
      adoIdentity: meta.adoIdentity,
      thisWeek: weekFigures?.utilisation ?? NONE,
      status: statusOf(input, { person, week: weekFigures, overloaded }),
      currentTasks: currentTasks(data, person.id),
    };
  });
  return {
    today: input.today,
    team: { id: data.team.id, name: data.team.name },
    week,
    people: rows,
    counts: counts(rows),
  };
}
