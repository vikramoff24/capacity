'use server';

import { and, eq } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { resolveTeam } from '@/db/load-input';
import { allocations, people, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { RAW_STATE_FOR } from '@/lib/domain';
import { type ActionResult, AppError, MESSAGES, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  type CreateWorkItemInput,
  createWorkItemSchema,
  type RemoveAllocationInput,
  removeAllocationSchema,
  type SaveWorkItemDetailsInput,
  saveWorkItemDetailsSchema,
  type SetAllocationInput,
  setAllocationSchema,
  type UpdateWorkItemInput,
  updateWorkItemSchema,
} from '../schema/work-item-schema';

type Saved = ActionResult<{ id: string }>;
type WorkItemRow = typeof workItems.$inferSelect;
interface ActionScope {
  db: Database;
  orgId: string;
}

/** Throws `END_BEFORE_START` (422) when both dates are set and the end is before the start. */
function assertOrdered(start: string | null, end: string | null): void {
  if (start !== null && end !== null && end < start) {
    throw new AppError('END_BEFORE_START', MESSAGES.endBeforeStart);
  }
}

/** Azure DevOps owns a synced item's title, dates, state and assignee (read-only sync, stage 1a). */
const ownedByAzureDevOps = () => new AppError('OWNED_BY_AZURE_DEVOPS', MESSAGES.ownedByAzureDevOps);

/** Throws `OWNED_BY_AZURE_DEVOPS` when the update changes a field the ticket owns; resending a value is fine. */
function assertNotOwned(
  current: WorkItemRow,
  next: Pick<WorkItemRow, 'title' | 'stateCategory' | 'startDate' | 'endDate'>,
): void {
  if (current.source !== 'azure_devops') return;
  const changed = (['title', 'stateCategory', 'startDate', 'endDate'] as const).some(
    (field) => next[field] !== current[field],
  );
  if (changed) throw ownedByAzureDevOps();
}

async function findOwn<T extends typeof workItems | typeof people>(
  { db, orgId }: ActionScope,
  table: T,
  id: string,
): Promise<T['$inferSelect']> {
  const [row] = await scoped(orgId, db).select(table, eq(table.id, id));
  if (!row) throw notFound(table === people ? 'Person' : 'Work item');
  return row;
}

function hasPatchFields(input: UpdateWorkItemInput): boolean {
  return Object.entries(input).some(([key, value]) => key !== 'id' && value !== undefined);
}

function rawStatePatch(current: WorkItemRow, stateCategory: UpdateWorkItemInput['stateCategory']) {
  if (stateCategory === undefined || current.source === 'azure_devops') return {};
  return { rawState: RAW_STATE_FOR[stateCategory] };
}

async function applyWorkItemUpdate(ctx: ActionScope, input: UpdateWorkItemInput): Promise<WorkItemRow> {
  const { id, start, end, ...patch } = input;
  const current = await findOwn(ctx, workItems, id);
  const startDate = start === undefined ? current.startDate : start;
  const endDate = end === undefined ? current.endDate : end;
  assertNotOwned(current, {
    title: patch.title ?? current.title,
    stateCategory: patch.stateCategory ?? current.stateCategory,
    startDate,
    endDate,
  });
  assertOrdered(startDate, endDate);
  if (!hasPatchFields(input)) return current;
  const [row] = await scoped(ctx.orgId, ctx.db).update(workItems, id, {
    ...patch,
    ...rawStatePatch(current, patch.stateCategory),
    startDate,
    endDate,
  });
  if (!row) throw notFound('Work item');
  return row;
}

async function upsertAllocation(
  ctx: ActionScope,
  item: WorkItemRow,
  { personId, pinnedPct }: { personId: string; pinnedPct: number | null },
): Promise<string> {
  const person = await findOwn(ctx, people, personId);
  if (person.teamId !== item.teamId) throw notFound('Person');
  const org = scoped(ctx.orgId, ctx.db);
  const [existing] = await org.select(
    allocations,
    and(eq(allocations.workItemId, item.id), eq(allocations.personId, personId)),
  );
  if (!existing && item.source === 'azure_devops') throw ownedByAzureDevOps();
  const [row] = existing
    ? await org.update(allocations, existing.id, { pinnedPct })
    : await org.insert(allocations, [{ workItemId: item.id, personId, pinnedPct }]);
  if (!row) throw notFound('Allocation');
  return row.id;
}

/** Adds a manual work item to the team. */
export async function createWorkItem(input: CreateWorkItemInput): Promise<Saved> {
  return runAction(createWorkItemSchema, input, async ({ db, orgId }, { teamId, start, end, ...item }) => {
    assertOrdered(start, end);
    const team = await resolveTeam(db, orgId, teamId);
    const [row] = await scoped(orgId, db).insert(workItems, [
      {
        ...item,
        teamId: team.id,
        startDate: start,
        endDate: end,
        source: 'manual',
        rawState: RAW_STATE_FOR[item.stateCategory],
      },
    ]);
    if (!row) throw notFound('Work item');
    return { id: row.id };
  });
}

/** Changes a work item's dates, title, state, estimate or notes; the merged dates must stay in order. */
export async function updateWorkItem(input: UpdateWorkItemInput): Promise<Saved> {
  return runAction(updateWorkItemSchema, input, async ({ db, orgId }, parsed) => {
    const row = await applyWorkItemUpdate({ db, orgId }, parsed);
    return { id: row.id };
  });
}

/**
 * Assigns a person to a work item, or changes their pinned %; one allocation per person and item. On a synced
 * item only the pinned % of its assignee may change: Azure DevOps owns who it is assigned to.
 */
export async function setAllocation(input: SetAllocationInput): Promise<Saved> {
  return runAction(setAllocationSchema, input, async ({ db, orgId }, { workItemId, personId, pinnedPct }) => {
    const item = await findOwn({ db, orgId }, workItems, workItemId);
    const id = await upsertAllocation({ db, orgId }, item, { personId, pinnedPct });
    return { id };
  });
}

/** Atomically saves work item field updates and assignee share (%) updates in one transaction. */
export async function saveWorkItemDetails(input: SaveWorkItemDetailsInput): Promise<Saved> {
  return runAction(
    saveWorkItemDetailsSchema,
    input,
    async ({ db, orgId }, { allocations: shares, ...itemPatch }) =>
      db.transaction(async (tx) => {
        const txCtx = { db: tx, orgId };
        const item = await applyWorkItemUpdate(txCtx, itemPatch);
        for (const share of shares) {
          await upsertAllocation(txCtx, item, share);
        }
        return { id: item.id };
      }),
  );
}

/** Unassigns a person from a work item (by allocation id); not on a synced item, whose assignee Azure DevOps owns. */
export async function removeAllocation(input: RemoveAllocationInput): Promise<Saved> {
  return runAction(removeAllocationSchema, input, async ({ db, orgId }, { id }) => {
    const org = scoped(orgId, db);
    const [allocation] = await org.select(allocations, eq(allocations.id, id));
    if (!allocation) throw notFound('Allocation');
    const item = await findOwn({ db, orgId }, workItems, allocation.workItemId);
    if (item.source === 'azure_devops') throw ownedByAzureDevOps();
    const removed = await org.remove(allocations, id);
    if (removed === 0) throw notFound('Allocation');
    return { id };
  });
}
