/**
 * Field readers for the Azure DevOps CSV import (Task 9), shared with the polling sync's mapper (Task 13):
 * dates, effort, state and the `Assigned To` identity.
 */
import { formatInTimeZone } from 'date-fns-tz';

import type { StateCategory } from '@/db/schema';
import { roundDays } from '@/engine/availability';
import type { ISODate } from '@/engine/types';

import { type DateCell, readDate } from './dates';
import { matchKey } from './normalise';
import { UNKNOWN_STATE_CATEGORY } from './status-map';

/** The plan's default Azure DevOps state map (Global Constraints); editable per organisation. */
export const DEFAULT_ADO_STATE_MAP: Readonly<Record<string, StateCategory>> = {
  New: 'not_started',
  Active: 'in_progress',
  Resolved: 'done',
  Closed: 'done',
  Removed: 'removed',
};

/** What happens to a Task without usable dates (CSV import and sync alike). */
export const ADO_DATE_WARNINGS = {
  no_dates: 'No start or finish date; the task goes to the backlog.',
  bad_dates: 'Only one date, an unreadable date or a finish before the start; the task goes to the backlog.',
} as const;

/** The problem message for a state the organisation's map doesn't know. */
export function unknownStateMessage(rawState: string): string {
  const what = rawState === '' ? 'No State' : `State "${rawState}" is not in the state mapping`;
  return `${what}; counted as in progress.`;
}

/** The problem message for an `Assigned To` that matches nobody in the team. */
export const unknownPersonMessage = (assignedTo: string): string =>
  `"${assignedTo}" is not in the team; the task is kept unassigned.`;

/** A work item's page in Azure DevOps, under `https://dev.azure.com/{org}/{project}`; null without the project URL. */
export const adoWorkItemUrl = (projectUrl: string | null | undefined, id: string | number): string | null =>
  projectUrl ? `${projectUrl.replace(/\/+$/, '')}/_workitems/edit/${id}` : null;

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?$/i;
const ISO_DAY = 'yyyy-MM-dd';
const UTC = 'Z';
const INVALID: DateCell = { kind: 'invalid' };

/**
 * An Azure DevOps date → `ISODate` in the team's timezone (Review Focus 1). Timestamps are instants
 * (`2026-11-10T18:30:00Z` is 11 Nov in Asia/Kolkata); a timestamp without a zone is read as UTC, which is
 * how Azure DevOps stores dates. A plain `YYYY-MM-DD` is already a calendar day and is kept as it is.
 */
export function readAdoDate(text: string, timezone: string): DateCell {
  const value = text.trim();
  if (value === '') return { kind: 'empty' };
  if (PLAIN_DATE.test(value)) return readDate(value);
  const parts = TIMESTAMP.exec(value);
  if (!parts) return INVALID;
  if (readDate(parts[1] ?? '').kind !== 'date') return INVALID;
  const instant = new Date(`${parts[1]}T${parts[2]}${parts[3] ?? UTC}`);
  if (Number.isNaN(instant.getTime())) return INVALID;
  const date: ISODate = formatInTimeZone(instant, timezone, ISO_DAY);
  return { kind: 'date', date };
}

export type AdoDateRange =
  { kind: 'range'; start: ISODate; end: ISODate } | { kind: 'no_dates' } | { kind: 'bad_dates' };

/**
 * Start and finish together. Neither → `no_dates`; only one, an unreadable one, or end before start →
 * `bad_dates` (Review Focus 2). Both kinds leave the item in the backlog.
 */
export function readAdoRange(start: DateCell, end: DateCell): AdoDateRange {
  if (start.kind === 'empty' && end.kind === 'empty') return { kind: 'no_dates' };
  if (start.kind !== 'date' || end.kind !== 'date' || end.date < start.date) return { kind: 'bad_dates' };
  return { kind: 'range', start: start.date, end: end.date };
}

export interface EffortUnit {
  effortUnit: 'hours' | 'days';
  hoursPerDay: number;
}

/** Remaining Work / Original Estimate → day units; blank, unreadable or negative → null. */
export function readEffort(text: string, unit: EffortUnit): number | null {
  const value = text.trim();
  const n = value === '' ? Number.NaN : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return roundDays(unit.effortUnit === 'hours' ? n / unit.hoursPerDay : n);
}

/** Raw state → category through the organisation's map: exact first, then trimmed and case-insensitive. */
export function mapAdoState(
  raw: string,
  stateMap: Readonly<Record<string, StateCategory>>,
): { stateCategory: StateCategory; known: boolean } {
  const exact = Object.hasOwn(stateMap, raw) ? stateMap[raw] : undefined;
  const loose = Object.entries(stateMap).find(([k]) => matchKey(k) === matchKey(raw))?.[1];
  const found = exact ?? loose;
  return found === undefined
    ? { stateCategory: UNKNOWN_STATE_CATEGORY, known: false }
    : { stateCategory: found, known: true };
}

/** A person the import can assign to: an existing member of the team. */
export interface AdoPersonRef {
  name: string;
  email: string | null;
  /** The person's Azure DevOps unique name (usually their sign-in email). */
  adoIdentity: string | null;
}

const IDENTITY = /^(.*?)\s*<([^<>]*)>\s*$/;

/** `Yasir Khan <yasir@acme.test>` → name and email; a bare name has no email. */
export function readIdentity(text: string): { name: string; email: string | null } {
  const parts = IDENTITY.exec(text);
  if (!parts) return { name: text.trim(), email: null };
  const email = (parts[2] ?? '').trim();
  return { name: (parts[1] ?? '').trim(), email: email === '' ? null : email };
}

/**
 * The person `Assigned To` names: by email (against the person's email or Azure DevOps identity) first,
 * then by name, trimmed and case-insensitive (Review Focus 4). Undefined when nobody matches.
 */
export function matchPerson(
  identity: { name: string; email: string | null },
  people: readonly AdoPersonRef[],
): AdoPersonRef | undefined {
  const email = identity.email === null ? null : matchKey(identity.email);
  const byEmail = people.find(
    (p) => email !== null && [p.email, p.adoIdentity].some((e) => e !== null && matchKey(e) === email),
  );
  return byEmail ?? people.find((p) => matchKey(p.name) === matchKey(identity.name));
}
