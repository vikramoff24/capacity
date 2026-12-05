import type { PeopleFilter } from '../constants/people-search-params';
import type { PersonRow, PersonStatus } from '../types/people-view';

/** Pure helpers for the People screen (no React). */

const FILTER_STATUS: Record<Exclude<PeopleFilter, 'all'>, PersonStatus> = {
  busy: 'busy',
  'on-leave': 'on_leave',
  overloaded: 'overloaded',
  free: 'free',
  inactive: 'inactive',
};

export const STATUS_LABEL: Record<PersonStatus, string> = {
  on_leave: 'On leave',
  overloaded: 'Overloaded',
  busy: 'Busy',
  free: 'Free',
  inactive: 'Inactive',
};

export const FILTER_LABEL: Record<PeopleFilter, string> = {
  all: 'All',
  busy: 'Busy',
  'on-leave': 'On leave',
  overloaded: 'Overloaded',
  free: 'Free',
  inactive: 'Inactive',
};

const matchesFilter = (row: PersonRow, filter: PeopleFilter) =>
  filter === 'all' || row.status === FILTER_STATUS[filter];

/** Active people (or inactive when `filter === 'inactive'`) whose name, role or skills contain `q`. */
export function filterPeople(
  rows: PersonRow[],
  { filter, q }: { filter: PeopleFilter; q: string },
): PersonRow[] {
  const needle = q.trim().toLowerCase();
  const pool = filter === 'inactive' ? rows.filter((r) => !r.isActive) : rows.filter((r) => r.isActive);
  return pool.filter(
    (row) =>
      matchesFilter(row, filter) &&
      [row.name, row.role ?? '', ...row.skills].some((text) => text.toLowerCase().includes(needle)),
  );
}

/** How many people each chip shows (before search); `all` and status chips count active members. */
export function filterCounts(rows: PersonRow[]): Record<PeopleFilter, number> {
  const active = rows.filter((r) => r.isActive);
  const count = (f: PeopleFilter) => active.filter((r) => matchesFilter(r, f)).length;
  return {
    all: count('all'),
    busy: count('busy'),
    'on-leave': count('on-leave'),
    overloaded: count('overloaded'),
    free: count('free'),
    inactive: rows.filter((r) => !r.isActive).length,
  };
}

/** The "Current task" cell: one task as "id title", several as their ids joined by "+", none as "—". */
export function currentTaskText(row: PersonRow): string {
  const [only, ...rest] = row.currentTasks;
  if (!only) return '—';
  const id = (t: PersonRow['currentTasks'][number]) => t.externalId ?? t.title;
  if (rest.length > 0) return row.currentTasks.map(id).join(' + ');
  return only.externalId && only.externalId !== only.title ? `${only.externalId} ${only.title}` : only.title;
}
