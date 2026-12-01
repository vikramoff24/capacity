/**
 * Assignments sheet → `excel` work items and allocations (design doc §8.2). Rows for the same work item
 * (same Azure DevOps id, or same title when unlinked) become one item spanning all their dates, with one
 * allocation per person. Rows without dates, or with unreadable or reversed dates, keep the item in the
 * backlog (null dates) with a warning (Review Focus 2). An unknown person keeps the item and skips only
 * the allocation.
 */
import { type DateRange, readDate, readRange } from './dates';
import { matchKey } from './normalise';
import { readPercent } from './percent';
import { type ProblemLog, problemLog } from './problems';
import type { SheetRow } from './sheet';
import { trackerStateCategory, UNKNOWN_STATE_CATEGORY } from './status-map';
import { readTaskCell } from './task-cell';
import type { ImportProblem, NewAllocation, NewWorkItem } from './types';

export const ASSIGNMENTS = {
  sheet: 'Assignments',
  person: 'Developer',
  task: 'Project / CR / Task',
  start: 'Start Date',
  end: 'End Date',
  status: 'Status',
  pct: 'Allocation %',
  notes: 'Notes',
} as const;
export const ASSIGNMENTS_REQUIRED = [
  ASSIGNMENTS.person,
  ASSIGNMENTS.task,
  ASSIGNMENTS.start,
  ASSIGNMENTS.end,
];

/** Work item type for tracker rows (the sheet doesn't say whether a row is a story, bug or task). */
export const TRACKER_ITEM_TYPE = 'Assignment';

const DATE_WARNINGS = {
  no_dates: 'No start or end date; the item goes to the backlog.',
  bad_dates: 'The dates are unreadable or the end is before the start; the item goes to the backlog.',
} as const;

interface State {
  people: ReadonlySet<string>;
  log: ProblemLog;
  items: Map<string, NewWorkItem>;
  allocations: Map<string, NewAllocation>;
}

const minDate = (a: string | null, b: string): string => (a === null || b < a ? b : a);
const maxDate = (a: string | null, b: string): string => (a === null || b > a ? b : a);

function readState(r: SheetRow, log: ProblemLog): Pick<NewWorkItem, 'rawState' | 'stateCategory'> {
  const rawState = r.text(ASSIGNMENTS.status) ?? '';
  const known = trackerStateCategory(rawState);
  if (known !== null) return { rawState, stateCategory: known };
  const what = rawState === '' ? 'No Status' : `Status "${rawState}" is not recognised`;
  log.warn(r.row, 'unknown_status', `${what}; counted as in progress.`);
  return { rawState, stateCategory: UNKNOWN_STATE_CATEGORY };
}

/** Adds the row's work item, or widens the existing one to cover the row's dates. */
function upsertItem(s: State, item: NewWorkItem, range: DateRange): void {
  const existing = s.items.get(item.key);
  if (!existing) {
    s.items.set(item.key, item);
    return;
  }
  if (range.kind !== 'range') return;
  existing.start = minDate(existing.start, range.start);
  existing.end = maxDate(existing.end, range.end);
}

function addAllocation(s: State, r: SheetRow, target: { workItemKey: string; range: DateRange }): void {
  const { workItemKey, range } = target;
  const name = r.text(ASSIGNMENTS.person);
  if (name === null || !s.people.has(matchKey(name))) {
    const who = name === null ? 'No developer on this row' : `"${name}" is not in Resources`;
    s.log.skip(r.row, 'unknown_person', `${who}; the work item is kept without this allocation.`);
    return;
  }
  const personKey = matchKey(name);
  const first = s.allocations.get(`${personKey}|${workItemKey}`);
  if (first) {
    s.log.skip(
      r.row,
      'duplicate_allocation',
      `${name} is already on this item in row ${first.sourceRow}; this row is skipped.`,
    );
    return;
  }
  const dated = range.kind === 'range';
  s.allocations.set(`${personKey}|${workItemKey}`, {
    personKey,
    workItemKey,
    pinnedPct: readPercent(r.value(ASSIGNMENTS.pct), r.numFmt(ASSIGNMENTS.pct)),
    start: dated ? range.start : null,
    end: dated ? range.end : null,
    sourceRow: r.row,
  });
}

function readRow(s: State, r: SheetRow): void {
  const task = readTaskCell(r.text(ASSIGNMENTS.task), r.link(ASSIGNMENTS.task));
  if (task.title === null) {
    s.log.skip(r.row, 'no_title', 'This row has no project, CR or task; it is skipped.');
    return;
  }
  const range = readRange(readDate(r.value(ASSIGNMENTS.start)), readDate(r.value(ASSIGNMENTS.end)));
  if (range.kind !== 'range') s.log.warn(r.row, range.kind, DATE_WARNINGS[range.kind]);
  const key = task.externalId === null ? `title:${matchKey(task.title)}` : `id:${task.externalId}`;
  const dated = range.kind === 'range';
  upsertItem(
    s,
    {
      key,
      source: 'excel',
      ...task,
      title: task.title,
      type: TRACKER_ITEM_TYPE,
      ...readState(r, s.log),
      start: dated ? range.start : null,
      end: dated ? range.end : null,
      remainingDays: null,
      estimateDays: null,
      parentTitle: null,
      parentUrl: null,
      notes: r.text(ASSIGNMENTS.notes),
      sourceRow: r.row,
    },
    range,
  );
  addAllocation(s, r, { workItemKey: key, range });
}

export function parseAssignments(
  rows: SheetRow[],
  people: ReadonlySet<string>,
): { workItems: NewWorkItem[]; allocations: NewAllocation[]; problems: ImportProblem[] } {
  const s: State = { people, log: problemLog(ASSIGNMENTS.sheet), items: new Map(), allocations: new Map() };
  rows.forEach((r) => readRow(s, r));
  return {
    workItems: [...s.items.values()],
    allocations: [...s.allocations.values()],
    problems: s.log.problems,
  };
}
