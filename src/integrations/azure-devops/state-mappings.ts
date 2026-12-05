/**
 * State mapping helpers for Azure DevOps sync: merges default and org-specific mappings, extracts
 * closed/removed state names for WIQL, and auto-registers unseen states during sync (lead decision A2).
 */
import { sql } from 'drizzle-orm';

import { stateMappings } from '@/db/schema';
import type { Scoped } from '@/db/scoped';
import { mapAdoState } from '@/import/ado-fields';
import { matchKey } from '@/import/normalise';
import { UNKNOWN_STATE_CATEGORY } from '@/import/status-map';
import type { ImportPreview, ImportProblemCode, NewWorkItem } from '@/import/types';
import { DEFAULT_STATE_MAP, type StateCategory } from '@/lib/domain';

import type { MappedWorkItem } from './map-work-item';

export interface SyncProblemDetail {
  itemId: number;
  code: ImportProblemCode;
  message: string;
  skipped: boolean;
}

export function buildSyncPreview(mapped: readonly MappedWorkItem[]): ImportPreview {
  return {
    people: [],
    leaves: [],
    holidays: [],
    workItems: mapped.flatMap((m) => (m.workItem ? [m.workItem] : [])),
    allocations: mapped.flatMap((m) => (m.workItem && m.allocation ? [m.allocation] : [])),
    problems: mapped.flatMap((m) => m.problems),
  };
}

export function toSyncProblemDetails(preview: ImportPreview): SyncProblemDetail[] {
  return preview.problems.map((p) => ({
    itemId: p.row,
    code: p.code,
    message: p.message,
    skipped: p.skipped,
  }));
}

/** Merges `DEFAULT_STATE_MAP` with the org's `state_mappings`, letting org rows override defaults case-insensitively. */
export function mergeOrgStateMap(
  own: readonly { rawState: string; category: StateCategory }[],
): Record<string, StateCategory> {
  const overridden = new Set(own.map((m) => matchKey(m.rawState)));
  const defaults = Object.entries(DEFAULT_STATE_MAP).filter(([raw]) => !overridden.has(matchKey(raw)));
  return {
    ...Object.fromEntries(defaults),
    ...Object.fromEntries(own.map((m) => [m.rawState, m.category])),
  };
}

/** Raw states categorised as `done` or `removed`; undated Tasks in these states stay excluded from sync. */
export function closedStateNames(stateMap: Readonly<Record<string, StateCategory>>): string[] {
  return Object.entries(stateMap)
    .filter(([, category]) => category === 'done' || category === 'removed')
    .map(([rawState]) => rawState);
}

/** Inserts any unseen non-empty `rawState` on synced items into `state_mappings` as `in_progress` without overwriting. */
export async function persistUnknownStates(
  org: Scoped,
  items: readonly NewWorkItem[],
  stateMap: Readonly<Record<string, StateCategory>>,
): Promise<void> {
  const seen = new Set<string>();
  const rows: { rawState: string; category: StateCategory }[] = [];
  for (const item of items) {
    const rawState = item.rawState.trim();
    if (rawState === '') continue;
    const key = matchKey(rawState);
    if (seen.has(key) || mapAdoState(rawState, stateMap).known) continue;
    seen.add(key);
    rows.push({ rawState, category: UNKNOWN_STATE_CATEGORY });
  }
  if (rows.length === 0) return;
  await org.upsert(stateMappings, {
    rows,
    target: [stateMappings.organisationId, stateMappings.rawState],
    set: { category: sql`${stateMappings.category}` },
  });
}
