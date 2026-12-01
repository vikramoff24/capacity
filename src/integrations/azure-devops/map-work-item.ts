/**
 * One Azure DevOps Task (as the REST API returns it) → the import preview rows the CSV import (Task 9) makes,
 * with the same field rules, shared through `src/import/ado-fields.ts`: UTC timestamps → team-timezone dates;
 * only one date or end before start → backlog with `bad_dates`; hours → days; unknown state → in progress;
 * `Assigned To` by email then name. Two rules the CSV import doesn't have:
 * - a Task with no dates takes its iteration's dates when the connection uses them (`datesFromSprint`);
 * - the estimate is never sent: in the sync the app owns it (plan Task 13), so `estimateDays` is null and
 *   `commitImport` keeps the stored value. Remaining Work still falls back to Original Estimate.
 */
import { z } from 'zod';

import {
  ADO_DATE_WARNINGS,
  adoWorkItemUrl,
  type AdoPersonRef,
  type EffortUnit,
  mapAdoState,
  matchPerson,
  readAdoDate,
  readAdoRange,
  readEffort,
  readIdentity,
  unknownPersonMessage,
  unknownStateMessage,
} from '@/import/ado-fields';
import { collapseSpaces, matchKey } from '@/import/normalise';
import { type ProblemLog, problemLog } from '@/import/problems';
import type { ImportProblem, NewAllocation, NewWorkItem } from '@/import/types';
import type { StateCategory } from '@/lib/domain';

import type { AdoIteration, AdoWorkItem } from './types';

/** The `sheet` of a sync problem; its `row` is the work item id. */
export const ADO_SYNC_SHEET = 'Azure DevOps';
/** Iteration dates are calendar days stored as midnight UTC, so they are read in UTC. */
const ITERATION_TIMEZONE = 'UTC';

export interface IterationDates {
  start: string;
  end: string;
}

export interface MapWorkItemContext extends EffortUnit {
  /** The team's IANA timezone. */
  timezone: string;
  /** The connection's date fields (default `Microsoft.VSTS.Scheduling.StartDate` / `FinishDate`). */
  startField: string;
  endField: string;
  /** Iteration path → its dates; empty when the connection doesn't use iteration dates. */
  iterationDates: ReadonlyMap<string, IterationDates>;
  stateMap: Readonly<Record<string, StateCategory>>;
  people: readonly AdoPersonRef[];
  /** `https://dev.azure.com/{org}/{project}`, for the work item and parent links. */
  projectUrl: string;
  /** Parent work item id → title (parents are User Stories or Bugs, fetched apart). */
  parentTitles: ReadonlyMap<number, string>;
}

export interface MappedWorkItem {
  workItem: NewWorkItem;
  allocation: NewAllocation | null;
  problems: ImportProblem[];
  /** True when the dates came from the Task's iteration. */
  datesFromSprint: boolean;
}

const F = {
  type: 'System.WorkItemType',
  title: 'System.Title',
  state: 'System.State',
  iteration: 'System.IterationPath',
  assignedTo: 'System.AssignedTo',
  parent: 'System.Parent',
  remaining: 'Microsoft.VSTS.Scheduling.RemainingWork',
  estimate: 'Microsoft.VSTS.Scheduling.OriginalEstimate',
} as const;

const identityField = z.union([
  z.string(),
  z.object({ displayName: z.string().optional(), uniqueName: z.string().optional() }),
]);

/** A field as text: strings as they are, numbers written out, anything else blank. */
function text(value: unknown): string {
  if (typeof value === 'string') return value;
  return typeof value === 'number' ? String(value) : '';
}

/** Iteration dates as calendar days, keyed by path; iterations without both dates are left out. */
export function iterationDateMap(iterations: readonly AdoIteration[]): Map<string, IterationDates> {
  const map = new Map<string, IterationDates>();
  for (const it of iterations) {
    const range = readAdoRange(
      readAdoDate(it.startDate ?? '', ITERATION_TIMEZONE),
      readAdoDate(it.finishDate ?? '', ITERATION_TIMEZONE),
    );
    if (range.kind === 'range') map.set(it.path, { start: range.start, end: range.end });
  }
  return map;
}

interface Mapping {
  item: AdoWorkItem;
  ctx: MapWorkItemContext;
  log: ProblemLog;
}

const field = (m: Mapping, name: string): unknown => m.item.fields[name];

function readDates(m: Mapping): Pick<NewWorkItem, 'start' | 'end'> & { datesFromSprint: boolean } {
  const { timezone, startField, endField, iterationDates } = m.ctx;
  const range = readAdoRange(
    readAdoDate(text(field(m, startField)), timezone),
    readAdoDate(text(field(m, endField)), timezone),
  );
  if (range.kind === 'range') return { start: range.start, end: range.end, datesFromSprint: false };
  const sprint = range.kind === 'no_dates' ? iterationDates.get(text(field(m, F.iteration))) : undefined;
  if (sprint) return { ...sprint, datesFromSprint: true };
  m.log.warn(m.item.id, range.kind, ADO_DATE_WARNINGS[range.kind]);
  return { start: null, end: null, datesFromSprint: false };
}

function readState(m: Mapping): Pick<NewWorkItem, 'rawState' | 'stateCategory'> {
  const rawState = text(field(m, F.state));
  const { stateCategory, known } = mapAdoState(rawState, m.ctx.stateMap);
  if (!known) m.log.warn(m.item.id, 'unknown_status', unknownStateMessage(rawState));
  return { rawState, stateCategory };
}

function readTitle(m: Mapping): string {
  const title = collapseSpaces(text(field(m, F.title)));
  if (title !== '') return title;
  m.log.warn(m.item.id, 'no_title', `Task ${m.item.id} has no title; it is named by its id.`);
  return `Task ${m.item.id}`;
}

function readParent(m: Mapping): Pick<NewWorkItem, 'parentTitle' | 'parentUrl'> {
  const parent = field(m, F.parent);
  if (typeof parent !== 'number') return { parentTitle: null, parentUrl: null };
  return {
    parentTitle: m.ctx.parentTitles.get(parent) ?? null,
    parentUrl: adoWorkItemUrl(m.ctx.projectUrl, parent),
  };
}

/** `Assigned To` as a name and email: the API sends an identity object, older payloads a `Name <email>` string. */
function readAssignee(m: Mapping): { name: string; email: string | null } | null {
  const parsed = identityField.safeParse(field(m, F.assignedTo));
  if (!parsed.success) return null;
  if (typeof parsed.data === 'string') return parsed.data.trim() === '' ? null : readIdentity(parsed.data);
  const name = parsed.data.displayName?.trim() ?? '';
  const email = parsed.data.uniqueName?.trim() || null;
  return name === '' && email === null ? null : { name, email };
}

function readAllocation(m: Mapping, workItemKey: string): NewAllocation | null {
  const assignee = readAssignee(m);
  if (assignee === null) return null;
  const person = matchPerson(assignee, m.ctx.people);
  if (!person) {
    m.log.skip(m.item.id, 'unknown_person', unknownPersonMessage(assignee.name || (assignee.email ?? '')));
    return null;
  }
  return {
    personKey: matchKey(person.name),
    workItemKey,
    pinnedPct: null,
    start: null,
    end: null,
    sourceRow: m.item.id,
  };
}

/** Maps one Task; never throws: anything odd becomes a problem on the Task's id. */
export function mapWorkItem(item: AdoWorkItem, ctx: MapWorkItemContext): MappedWorkItem {
  const m: Mapping = { item, ctx, log: problemLog(ADO_SYNC_SHEET) };
  const externalId = String(item.id);
  const key = `id:${externalId}`;
  const { datesFromSprint, ...dates } = readDates(m);
  const workItem: NewWorkItem = {
    key,
    source: 'azure_devops',
    externalId,
    url: adoWorkItemUrl(ctx.projectUrl, externalId),
    title: readTitle(m),
    type: text(field(m, F.type)) || 'Task',
    ...readState(m),
    ...dates,
    remainingDays:
      readEffort(text(field(m, F.remaining)), ctx) ?? readEffort(text(field(m, F.estimate)), ctx),
    estimateDays: null,
    ...readParent(m),
    notes: null,
    sourceRow: item.id,
  };
  return { workItem, allocation: readAllocation(m, key), problems: m.log.problems, datesFromSprint };
}
