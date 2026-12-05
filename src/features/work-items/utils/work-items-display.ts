import { formatDayRange, formatDays } from '@/lib/format';
import { type HealthTone, healthTone } from '@/lib/health-display';
import { isIsoCalendarDate } from '@/lib/iso-dates';

import type { HealthFilter } from '../constants/work-items-search-params';
import type { WorkItemRow } from '../types/work-items-view';

/** Pure helpers for the Work items screen (no React). */

const FILTER_TONE: Record<Exclude<HealthFilter, 'all'>, HealthTone> = {
  overdue: 'overdue',
  'at-risk': 'at_risk',
  overloaded: 'overloaded',
  'on-track': 'on_track',
};

export const HEALTH_FILTER_LABEL: Record<HealthFilter, string> = {
  all: 'All',
  overdue: 'Overdue',
  'at-risk': 'At risk',
  overloaded: 'Overloaded',
  'on-track': 'On track',
};

export interface DateRangeFilter {
  from: string | null;
  to: string | null;
}

const EMPTY_DATE_RANGE: DateRangeFilter = { from: null, to: null };

const validIso = (value: string | null): string | null =>
  value !== null && isIsoCalendarDate(value) ? value : null;

const matches = (row: WorkItemRow, filter: HealthFilter) =>
  filter === 'all' || healthTone(row) === FILTER_TONE[filter];

function overlapsRange(row: WorkItemRow, range: DateRangeFilter): boolean {
  if (row.start === null || row.end === null) return false;
  if (range.from !== null && row.end < range.from) return false;
  return range.to === null || row.start <= range.to;
}

/** Scheduled items whose `[start, end]` window overlaps `[from, to]` (inclusive). */
export function filterByDateRange(rows: WorkItemRow[], range: DateRangeFilter): WorkItemRow[] {
  const from = validIso(range.from);
  const to = validIso(range.to);
  if (from === null && to === null) return rows;
  if (from !== null && to !== null && to < from) return [];
  return rows.filter((row) => overlapsRange(row, { from, to }));
}

export const filterItems = (
  rows: WorkItemRow[],
  filter: HealthFilter,
  range: DateRangeFilter = EMPTY_DATE_RANGE,
): WorkItemRow[] => filterByDateRange(rows, range).filter((row) => matches(row, filter));

export function healthFilterCounts(rows: WorkItemRow[]): Record<HealthFilter, number> {
  const count = (f: HealthFilter) => rows.filter((r) => matches(r, f)).length;
  return {
    all: count('all'),
    overdue: count('overdue'),
    'at-risk': count('at-risk'),
    overloaded: count('overloaded'),
    'on-track': count('on-track'),
  };
}

/** What `?item=` holds for a row: its Azure DevOps id when it has one, else the app's id. */
export const itemHandle = (row: WorkItemRow): string => row.externalId ?? row.id;

export const findItem = (rows: WorkItemRow[], handle: string | null): WorkItemRow | undefined =>
  handle === null ? undefined : rows.find((r) => itemHandle(r) === handle || r.id === handle);

/** "Azure DevOps · Task 98324", "Excel import" or "Manual item". */
export function sourceLabel(row: WorkItemRow): string {
  switch (row.source) {
    case 'azure_devops':
      return `Azure DevOps · ${row.type} ${row.externalId ?? ''}`.trim();
    case 'excel':
      return 'Excel import';
    case 'manual':
      return 'Manual item';
  }
}

export const assigneeNames = (row: WorkItemRow): string =>
  row.assignees.map((a) => a.name).join(', ') || 'Unassigned';

export function datesText(row: WorkItemRow, currentYear: number): string {
  if (row.start === null || row.end === null) return 'No dates';
  return formatDayRange({ from: row.start, to: row.end }, currentYear);
}

const STATE_LABEL: Record<WorkItemRow['stateCategory'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
  removed: 'Removed',
};

/** The ticket's own state when it has one ("Active"), else the category in words. */
export const stateText = (row: WorkItemRow): string => row.rawState || STATE_LABEL[row.stateCategory];

export const remainingText = (row: WorkItemRow): string => {
  const days = row.remainingDays ?? row.estimateDays;
  return days === null ? 'Not estimated' : formatDays(days);
};

/** "synced 2 min ago", "synced just now" or "not synced yet". */
export function syncedText(minutes: number | null): string {
  if (minutes === null) return 'not synced yet';
  return minutes === 0 ? 'synced just now' : `synced ${minutes} min ago`;
}
