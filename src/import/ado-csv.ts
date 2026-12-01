/**
 * Imports an Azure DevOps query exported as CSV (design doc §8, the fallback until live sync) as an
 * `ImportPreview` of `azure_devops` work items and their allocations. Only `Task` rows are imported;
 * other rows (User Stories, Bugs) only lend their titles to the Tasks that name them as `Parent`.
 * Pure parsing: nothing is written; `commitImport` does that.
 */
import Papa from 'papaparse';

import type { StateCategory } from '@/db/schema';

import {
  type AdoPersonRef,
  type EffortUnit,
  mapAdoState,
  matchPerson,
  readAdoDate,
  readAdoRange,
  readEffort,
  readIdentity,
} from './ado-fields';
import { collapseSpaces, matchKey } from './normalise';
import { type ProblemLog, problemLog } from './problems';
import {
  ImportFormatError,
  type ImportPreview,
  importPreviewSchema,
  type NewAllocation,
  type NewWorkItem,
} from './types';

export { type AdoPersonRef, DEFAULT_ADO_STATE_MAP } from './ado-fields';

export interface ParseAdoCsvOptions extends EffortUnit {
  /** The team's IANA timezone; dates are calendar days there. */
  timezone: string;
  /** Raw Azure DevOps state → category (the organisation's `state_mappings`). */
  stateMap: Readonly<Record<string, StateCategory>>;
  /** The team's people, for `Assigned To`. Unmatched assignees are reported, never created. */
  people: readonly AdoPersonRef[];
  /** `https://dev.azure.com/{org}/{project}`; without it work items and parents have no link. */
  projectUrl?: string | null;
}

export const ADO_CSV = {
  sheet: 'Azure DevOps CSV',
  id: 'ID',
  type: 'Work Item Type',
  title: 'Title',
  state: 'State',
  assignedTo: 'Assigned To',
  start: 'Start Date',
  end: 'Finish Date',
  remaining: 'Remaining Work',
  estimate: 'Original Estimate',
  iteration: 'Iteration Path',
  parent: 'Parent',
} as const;
const REQUIRED = [
  ADO_CSV.id,
  ADO_CSV.type,
  ADO_CSV.title,
  ADO_CSV.state,
  ADO_CSV.assignedTo,
  ADO_CSV.start,
  ADO_CSV.end,
];

export const ADO_TASK_TYPE = 'Task';
/** The header is row 1, so the first record is row 2. */
const FIRST_DATA_ROW = 2;
const BOM = /^﻿/;
const WORK_ITEM_ID = /^\d+$/;

const DATE_WARNINGS = {
  no_dates: 'No start or finish date; the task goes to the backlog.',
  bad_dates: 'Only one date, an unreadable date or a finish before the start; the task goes to the backlog.',
} as const;

interface CsvRow {
  row: number;
  get: (column: string) => string;
}

interface Context {
  opts: ParseAdoCsvOptions;
  log: ProblemLog;
  /** Every row's title by ID, Tasks or not, for parent titles. */
  titles: ReadonlyMap<string, string>;
  items: Map<string, NewWorkItem>;
  allocations: NewAllocation[];
}

function readRows(text: string): CsvRow[] {
  const parsed = Papa.parse<Record<string, string | undefined>>(text.replace(BOM, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => matchKey(h),
  });
  const columns = new Set(parsed.meta.fields ?? []);
  const missing = REQUIRED.filter((c) => !columns.has(matchKey(c)));
  if (missing.length > 0) {
    throw new ImportFormatError(
      `This is not an Azure DevOps query export: it has no ${missing.join(', ')} column. Export the query with these columns: ${REQUIRED.join(', ')}.`,
    );
  }
  return parsed.data.map((record, i) => ({
    row: i + FIRST_DATA_ROW,
    get: (column) => record[matchKey(column)]?.trim() ?? '',
  }));
}

const itemUrl = (projectUrl: string | null | undefined, id: string): string | null =>
  projectUrl ? `${projectUrl.replace(/\/+$/, '')}/_workitems/edit/${id}` : null;

function readParent(c: Context, r: CsvRow): Pick<NewWorkItem, 'parentTitle' | 'parentUrl'> {
  const id = r.get(ADO_CSV.parent);
  if (!WORK_ITEM_ID.test(id)) return { parentTitle: null, parentUrl: null };
  return { parentTitle: c.titles.get(id) ?? null, parentUrl: itemUrl(c.opts.projectUrl, id) };
}

function readState(c: Context, r: CsvRow): Pick<NewWorkItem, 'rawState' | 'stateCategory'> {
  const rawState = r.get(ADO_CSV.state);
  const { stateCategory, known } = mapAdoState(rawState, c.opts.stateMap);
  if (!known) {
    const what = rawState === '' ? 'No State' : `State "${rawState}" is not in the state mapping`;
    c.log.warn(r.row, 'unknown_status', `${what}; counted as in progress.`);
  }
  return { rawState, stateCategory };
}

function readDates(c: Context, r: CsvRow): Pick<NewWorkItem, 'start' | 'end'> {
  const { timezone } = c.opts;
  const range = readAdoRange(
    readAdoDate(r.get(ADO_CSV.start), timezone),
    readAdoDate(r.get(ADO_CSV.end), timezone),
  );
  if (range.kind === 'range') return { start: range.start, end: range.end };
  c.log.warn(r.row, range.kind, DATE_WARNINGS[range.kind]);
  return { start: null, end: null };
}

function readEfforts(c: Context, r: CsvRow): Pick<NewWorkItem, 'remainingDays' | 'estimateDays'> {
  const estimateDays = readEffort(r.get(ADO_CSV.estimate), c.opts);
  return { remainingDays: readEffort(r.get(ADO_CSV.remaining), c.opts) ?? estimateDays, estimateDays };
}

function addAllocation(c: Context, r: CsvRow, workItemKey: string): void {
  const assignedTo = r.get(ADO_CSV.assignedTo);
  if (assignedTo === '') return;
  const person = matchPerson(readIdentity(assignedTo), c.opts.people);
  if (!person) {
    c.log.skip(r.row, 'unknown_person', `"${assignedTo}" is not in the team; the task is kept unassigned.`);
    return;
  }
  c.allocations.push({
    personKey: matchKey(person.name),
    workItemKey,
    pinnedPct: null,
    start: null,
    end: null,
    sourceRow: r.row,
  });
}

/** The row's ID and title, or null (with the problem logged) when the row can't be imported. */
function readIdentityColumns(c: Context, r: CsvRow): { id: string; title: string } | null {
  const id = r.get(ADO_CSV.id);
  const title = collapseSpaces(r.get(ADO_CSV.title));
  if (id === '') c.log.skip(r.row, 'no_id', 'This task has no ID; it is skipped.');
  else if (title === '') c.log.skip(r.row, 'no_title', `Task ${id} has no title; it is skipped.`);
  else if (c.items.has(`id:${id}`))
    c.log.skip(r.row, 'duplicate_item', `Task ${id} appears twice; this row is skipped.`);
  else return { id, title };
  return null;
}

function readTask(c: Context, r: CsvRow): void {
  const ids = readIdentityColumns(c, r);
  if (ids === null) return;
  const key = `id:${ids.id}`;
  c.items.set(key, {
    key,
    source: 'azure_devops',
    externalId: ids.id,
    url: itemUrl(c.opts.projectUrl, ids.id),
    title: ids.title,
    type: r.get(ADO_CSV.type),
    ...readState(c, r),
    ...readDates(c, r),
    ...readEfforts(c, r),
    ...readParent(c, r),
    notes: null,
    sourceRow: r.row,
  });
  addAllocation(c, r, key);
}

/**
 * Parses the CSV into a preview with problems flagged. Throws `ImportFormatError` (a message safe to
 * show) when a required column is missing. `people`, `leaves` and `holidays` are always empty.
 */
export function parseAdoCsv(text: string, opts: ParseAdoCsvOptions): ImportPreview {
  const rows = readRows(text);
  const isTask = (r: CsvRow) => matchKey(r.get(ADO_CSV.type)) === matchKey(ADO_TASK_TYPE);
  const c: Context = {
    opts,
    log: problemLog(ADO_CSV.sheet),
    titles: new Map(rows.map((r) => [r.get(ADO_CSV.id), collapseSpaces(r.get(ADO_CSV.title))])),
    items: new Map(),
    allocations: [],
  };
  rows.filter(isTask).forEach((r) => readTask(c, r));
  return importPreviewSchema.parse({
    people: [],
    leaves: [],
    holidays: [],
    workItems: [...c.items.values()],
    allocations: c.allocations,
    problems: c.log.problems,
  });
}
