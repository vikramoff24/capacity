/**
 * One Azure DevOps Task (as the REST API returns it) → the import preview rows the CSV import (Task 9) makes,
 * with the same field rules, shared through `src/import/ado-fields.ts`: UTC timestamps → team-timezone dates;
 * open Tasks without dates → backlog (`start: null, end: null`); closed/removed dateless Tasks, one-sided or
 * reversed dates → skipped; hours → days; unknown state → in progress; `Assigned To` by email then name; and
 * the estimate is never sent: in the sync the app owns it (plan Task 13), so `estimateDays` is null and
 * `commitImport` keeps the stored value. Remaining Work still falls back to Original Estimate.
 */
import { z } from 'zod';

import {
  ADO_DATE_WARNINGS,
  type AdoPersonRef,
  adoWorkItemUrl,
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

import type { AdoWorkItem } from './types';

/** The `sheet` of a sync problem; its `row` is the work item id. */
export const ADO_SYNC_SHEET = 'Azure DevOps';

const SYNC_DATE_SKIPS = {
  no_dates_closed: 'Missing start and end date on a closed or removed Task; skipped.',
  bad_dates: 'Only one date, an unreadable date or an end before the start; skipped.',
} as const;

export interface MapWorkItemContext extends EffortUnit {
  /** The team's IANA timezone. */
  timezone: string;
  /** The connection's date fields (default `Microsoft.VSTS.Scheduling.StartDate` / `Custom.EndDate`). */
  startField: string;
  endField: string;
  stateMap: Readonly<Record<string, StateCategory>>;
  people: readonly AdoPersonRef[];
  /** `https://dev.azure.com/{org}`, combined with `System.TeamProject` for item and parent links. */
  organizationUrl: string;
  /** Parent work item id → title (parents are User Stories or Bugs, fetched apart). */
  parentTitles: ReadonlyMap<number, string>;
}

export interface MappedWorkItem {
  workItem: NewWorkItem | null;
  allocation: NewAllocation | null;
  problems: ImportProblem[];
}

const F = {
  type: 'System.WorkItemType',
  teamProject: 'System.TeamProject',
  title: 'System.Title',
  state: 'System.State',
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

interface Mapping {
  item: AdoWorkItem;
  ctx: MapWorkItemContext;
  log: ProblemLog;
}

const field = (m: Mapping, name: string): unknown => m.item.fields[name];

function readDatesAndState(
  m: Mapping,
): Pick<NewWorkItem, 'rawState' | 'stateCategory' | 'start' | 'end'> | null {
  const { timezone, startField, endField } = m.ctx;
  const range = readAdoRange(
    readAdoDate(text(field(m, startField)), timezone),
    readAdoDate(text(field(m, endField)), timezone),
  );
  if (range.kind === 'bad_dates') {
    m.log.skip(m.item.id, 'bad_dates', SYNC_DATE_SKIPS.bad_dates);
    return null;
  }
  const state = readState(m);
  if (range.kind === 'range') return { ...state, start: range.start, end: range.end };
  if (state.stateCategory === 'done' || state.stateCategory === 'removed') {
    m.log.skip(m.item.id, 'no_dates', SYNC_DATE_SKIPS.no_dates_closed);
    return null;
  }
  m.log.warn(m.item.id, 'no_dates', ADO_DATE_WARNINGS.no_dates);
  return { ...state, start: null, end: null };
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

const itemProjectUrl = (item: AdoWorkItem, organizationUrl: string): string => {
  const base = organizationUrl.replace(/\/+$/, '');
  const project = text(item.fields[F.teamProject]).trim();
  return project ? `${base}/${encodeURIComponent(project)}` : base;
};

function readParent(m: Mapping): Pick<NewWorkItem, 'parentTitle' | 'parentUrl'> {
  const parent = field(m, F.parent);
  if (typeof parent !== 'number') return { parentTitle: null, parentUrl: null };
  return {
    parentTitle: m.ctx.parentTitles.get(parent) ?? null,
    parentUrl: adoWorkItemUrl(itemProjectUrl(m.item, m.ctx.organizationUrl), parent),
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

export interface TeamMemberIdentity {
  isActive: boolean;
  adoIdentity: string | null;
  email: string | null;
}

/** Unique, non-empty Azure DevOps emails of active team members (`adoIdentity` first, then `email`). */
export function assigneeEmails(members: readonly TeamMemberIdentity[]): string[] {
  return [
    ...new Set(
      members
        .filter((m) => m.isActive)
        .flatMap((m) => {
          const address = (m.adoIdentity ?? m.email)?.trim();
          return address ? [address] : [];
        }),
    ),
  ];
}

/** Maps one Task; open undated Tasks go to Backlog, while bad dates or closed undated Tasks are skipped. */
export function mapWorkItem(item: AdoWorkItem, ctx: MapWorkItemContext): MappedWorkItem {
  const m: Mapping = { item, ctx, log: problemLog(ADO_SYNC_SHEET) };
  const datesAndState = readDatesAndState(m);
  if (datesAndState === null) return { workItem: null, allocation: null, problems: m.log.problems };
  const externalId = String(item.id);
  const key = `id:${externalId}`;
  const workItem: NewWorkItem = {
    key,
    source: 'azure_devops',
    externalId,
    url: adoWorkItemUrl(itemProjectUrl(item, ctx.organizationUrl), externalId),
    title: readTitle(m),
    type: text(field(m, F.type)) || 'Task',
    ...datesAndState,
    remainingDays:
      readEffort(text(field(m, F.remaining)), ctx) ?? readEffort(text(field(m, F.estimate)), ctx),
    estimateDays: null,
    ...readParent(m),
    notes: null,
    sourceRow: item.id,
  };
  return { workItem, allocation: readAllocation(m, key), problems: m.log.problems };
}
