/**
 * Work items and allocations for `commitImport`.
 *
 * Natural keys: a work item with an external id is `(organisation, source, external id)` (the database's
 * unique key); one without (an unlinked Excel tracker row) is `(organisation, team, source, normalised
 * title)` among that source's items with no external id. An allocation is `(work item, person)`.
 */
import { and, eq, inArray, isNotNull, isNull, notInArray, or, type SQL } from 'drizzle-orm';

import { allocations, workItems, type WorkItemSource } from '@/db/schema';
import { excluded } from '@/db/scoped';

import { type CommitContext, firstByKey, importedOrKept, resolve, upsertByKey } from './commit-context';
import { matchKey } from './normalise';
import type { NewAllocation, NewWorkItem } from './types';

const sourceKey = (source: WorkItemSource, key: string) => `${source}|${key}`;

type WorkItemRow = typeof workItems.$inferSelect;

/** The natural key of a stored item (the query below only returns title-keyed items of this team). */
const storedKey = (w: WorkItemRow): string =>
  sourceKey(w.source, w.externalId === null ? `title:${matchKey(w.title)}` : `id:${w.externalId}`);

async function existingItems(
  ctx: CommitContext,
  items: readonly NewWorkItem[],
): Promise<Map<string, string>> {
  const sources = [...new Set(items.map((i) => i.source))];
  const externalIds = items.flatMap((i) => (i.externalId === null ? [] : [i.externalId]));
  const rows = await ctx.org.select(
    workItems,
    and(
      inArray(workItems.source, sources),
      or(
        inArray(workItems.externalId, externalIds),
        and(isNull(workItems.externalId), eq(workItems.teamId, ctx.teamId)),
      ),
    ),
  );
  return new Map(rows.map((w) => [storedKey(w), w.id]));
}

/**
 * Ticket-owned fields follow the import. Fields the app may own (estimate, notes) and links the import
 * may lack (a CSV without the project URL) keep their stored value when the import has none.
 */
const WORK_ITEM_SET = {
  title: excluded(workItems.title),
  type: excluded(workItems.type),
  rawState: excluded(workItems.rawState),
  stateCategory: excluded(workItems.stateCategory),
  startDate: excluded(workItems.startDate),
  endDate: excluded(workItems.endDate),
  remainingDays: excluded(workItems.remainingDays),
  isMissingFromLastImport: excluded(workItems.isMissingFromLastImport),
  estimateDays: importedOrKept(workItems.estimateDays),
  notes: importedOrKept(workItems.notes),
  url: importedOrKept(workItems.url),
  parentTitle: importedOrKept(workItems.parentTitle),
  parentUrl: importedOrKept(workItems.parentUrl),
};

/** Upserts the items; returns preview work item key → id. Reappearing items lose their missing flag. */
export async function commitWorkItems(
  ctx: CommitContext,
  items: readonly NewWorkItem[],
): Promise<Map<string, string>> {
  if (items.length === 0) return new Map();
  const rows = firstByKey(items, (i) => sourceKey(i.source, i.key)).map(({ key, row: i }) => ({
    key,
    row: {
      teamId: ctx.teamId,
      source: i.source,
      externalId: i.externalId,
      url: i.url,
      title: i.title,
      type: i.type,
      rawState: i.rawState,
      stateCategory: i.stateCategory,
      startDate: i.start,
      endDate: i.end,
      remainingDays: i.remainingDays,
      estimateDays: i.estimateDays,
      parentTitle: i.parentTitle,
      parentUrl: i.parentUrl,
      notes: i.notes,
      isMissingFromLastImport: false,
    },
  }));
  const ids = await upsertByKey(ctx, workItems, {
    existing: await existingItems(ctx, items),
    rows,
    set: WORK_ITEM_SET,
  });
  return new Map(items.map((i) => [i.key, resolve(ids, sourceKey(i.source, i.key), 'work item')]));
}

export interface MissingScope {
  sources: WorkItemSource[];
  ids: string[];
  /** When `azure_devops` is present, scopes missing-flagging to live items (`true`) or CSV items (`false`). */
  adoHasUrl?: boolean;
}

function sourceScope(sources: WorkItemSource[], adoHasUrl: boolean | undefined): SQL | undefined {
  if (adoHasUrl === undefined || !sources.includes('azure_devops')) {
    return inArray(workItems.source, sources);
  }
  const adoScope = and(
    eq(workItems.source, 'azure_devops'),
    adoHasUrl ? isNotNull(workItems.url) : isNull(workItems.url),
  );
  const others = sources.filter((s) => s !== 'azure_devops');
  return others.length === 0 ? adoScope : or(adoScope, inArray(workItems.source, others));
}

/**
 * Flags the team's items of the imported sources that this import didn't contain (never deletes them).
 * Only the same source (and for `azure_devops`, live items with URLs vs CSV items without URLs): an Excel
 * import never flags Azure DevOps items, and ad-hoc CSVs never flag live-synced items. Returns how many were flagged.
 */
export async function markMissing(ctx: CommitContext, present: MissingScope): Promise<number> {
  if (present.sources.length === 0) return 0;
  const flagged = await ctx.org.updateWhere(
    workItems,
    and(
      eq(workItems.teamId, ctx.teamId),
      sourceScope(present.sources, present.adoHasUrl),
      eq(workItems.isMissingFromLastImport, false),
      notInArray(workItems.id, present.ids),
    ),
    { isMissingFromLastImport: true },
  );
  return flagged.length;
}

export interface AllocationRefs {
  people: ReadonlyMap<string, string>;
  items: ReadonlyMap<string, string>;
  /** Azure DevOps items in this import: the ticket owns their assignee, so their allocations mirror it. */
  mirroredItemIds: string[];
}

/** The lead's pinned % and per-person dates are kept when the import has none (an ADO Task has none). */
const ALLOCATION_SET = {
  pinnedPct: importedOrKept(allocations.pinnedPct),
  startDate: importedOrKept(allocations.startDate),
  endDate: importedOrKept(allocations.endDate),
};

/**
 * Upserts allocations by (work item, person). On Azure DevOps items, allocations to anyone the ticket no
 * longer names are removed; Excel allocations are only ever added or updated.
 */
export async function commitAllocations(
  ctx: CommitContext,
  rows: readonly NewAllocation[],
  refs: AllocationRefs,
): Promise<void> {
  const resolved = rows.map((a) => ({
    a,
    workItemId: resolve(refs.items, a.workItemKey, 'work item'),
    personId: resolve(refs.people, a.personKey, 'person'),
  }));
  const itemIds = [...new Set([...resolved.map((r) => r.workItemId), ...refs.mirroredItemIds])];
  const stored =
    itemIds.length === 0 ? [] : await ctx.org.select(allocations, inArray(allocations.workItemId, itemIds));
  const ids = await upsertByKey(ctx, allocations, {
    existing: new Map(stored.map((s) => [`${s.workItemId}|${s.personId}`, s.id])),
    rows: firstByKey(resolved, (r) => `${r.workItemId}|${r.personId}`).map(({ key, row: r }) => ({
      key,
      row: {
        workItemId: r.workItemId,
        personId: r.personId,
        pinnedPct: r.a.pinnedPct,
        startDate: r.a.start,
        endDate: r.a.end,
      },
    })),
    set: ALLOCATION_SET,
  });
  if (refs.mirroredItemIds.length === 0) return;
  await ctx.org.removeWhere(
    allocations,
    and(inArray(allocations.workItemId, refs.mirroredItemIds), notInArray(allocations.id, [...ids.values()])),
  );
}
