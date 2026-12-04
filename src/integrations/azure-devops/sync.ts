/**
 * The read-only Azure DevOps polling sync (design doc §8, plan Task 13). Each run, for one team's connection:
 * 1. skips when the connection is stopped or another run holds the lock (`sync-runs.ts`);
 * 2. queries dated Tasks assigned to the team's active members (matched by Azure DevOps email) changed since
 *    the last success (less `SYNC_OVERLAP_MINUTES`), plus any newly-in-scope Tasks on manual/reconcile runs,
 *    and upserts them in one transaction through `commitImport` (app-owned fields kept);
 * 3. on manual sync or the first successful run of each `RECONCILE_INTERVAL_MINUTES` window, flags the team's
 *    synced items whose Task is no longer in scope (`missing_from_last_import`, never deleted) and unflags any
 *    that are back;
 * 4. records the run and updates the connection: a token error stops it, a passing error leaves it connected;
 * 5. logs one structured line. The token is decrypted only to build the client and is never logged.
 */
import { and, eq, inArray, notInArray } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { resolveTeam, type TeamRow } from '@/db/load-input';
import { people, stateMappings, workItems } from '@/db/schema';
import { type Scoped, scoped } from '@/db/scoped';
import { commitImport } from '@/import/commit';
import type { ImportPreview } from '@/import/types';
import { DEFAULT_STATE_MAP } from '@/lib/domain';
import { type Logger, logger } from '@/lib/logger';
import { getToday } from '@/lib/today';

import { decryptToken } from '../crypto';
import { AdoError, createAzureDevOpsClient } from './client';
import { connectionStatus } from './connection-status';
import { type ConnectionRow, findConnection } from './connection-store';
import {
  ADO_TASK_FIELDS,
  MS_PER_MINUTE,
  RECONCILE_INTERVAL_MINUTES,
  SYNC_OVERLAP_MINUTES,
} from './constants';
import { assigneeEmails, type MappedWorkItem, mapWorkItem, type MapWorkItemContext } from './map-work-item';
import { finishRun, type RunCounts, type SkipReason, startRun, type SyncTrigger } from './sync-runs';
import type { AdoConnectionConfig, AdoWorkItem, AzureDevOpsClient } from './types';

export type { SyncTrigger } from './sync-runs';

export interface SyncOptions {
  trigger: SyncTrigger;
  /** The clock for everything the run decides and records. */
  now: Date;
  /** Builds the client from the decrypted connection (tests swap it); defaults to the real client. */
  createClient?: (config: AdoConnectionConfig) => AzureDevOpsClient;
  log?: Logger;
}

/** Counts are rows written by the commit (work items and their allocations together). */
export type SyncRunResult =
  | { status: 'skipped'; reason: SkipReason }
  | ({ status: 'ok' | 'partial'; runId: string; problems: number; reconciled: boolean } & RunCounts)
  | { status: 'failed'; runId: string; errorCode: string };

interface SyncContext {
  db: Database;
  org: Scoped;
  orgId: string;
  team: TeamRow;
  conn: ConnectionRow;
}

const PARENT_FIELDS = ['System.Title'];
const NOTHING_COMMITTED = { created: 0, updated: 0, markedMissing: 0 };

/** True on the first successful run of each reconcile window (and on the very first run). */
export function isReconcileDue(lastSuccessAt: Date | null, now: Date): boolean {
  if (lastSuccessAt === null) return true;
  const window = (d: Date) => Math.floor(d.getTime() / (RECONCILE_INTERVAL_MINUTES * MS_PER_MINUTE));
  return window(lastSuccessAt) !== window(now);
}

const projectUrl = (conn: ConnectionRow) =>
  `${conn.organizationUrl.replace(/\/+$/, '')}/${encodeURIComponent(conn.project)}`;

function clientFor(conn: ConnectionRow, opts: SyncOptions): AzureDevOpsClient {
  const token = decryptToken({ ciphertext: conn.tokenCiphertext, iv: conn.tokenIv, tag: conn.tokenTag });
  const config = { organizationUrl: conn.organizationUrl, project: conn.project, token };
  return (opts.createClient ?? createAzureDevOpsClient)(config);
}

type PersonRow = typeof people.$inferSelect;

async function parentTitles(client: AzureDevOpsClient, items: AdoWorkItem[]): Promise<Map<number, string>> {
  const ids = [
    ...new Set(
      items.flatMap((i) =>
        typeof i.fields['System.Parent'] === 'number' ? [i.fields['System.Parent']] : [],
      ),
    ),
  ];
  if (ids.length === 0) return new Map();
  const parents = await client.getWorkItems(ids, PARENT_FIELDS);
  return new Map(
    parents.map((p) => [p.id, typeof p.fields['System.Title'] === 'string' ? p.fields['System.Title'] : '']),
  );
}

async function mapContext(
  ctx: SyncContext,
  client: AzureDevOpsClient,
  { items, members }: { items: AdoWorkItem[]; members: PersonRow[] },
): Promise<MapWorkItemContext> {
  const { conn, team, org } = ctx;
  const [parents, own] = await Promise.all([parentTitles(client, items), org.select(stateMappings)]);
  return {
    timezone: team.timezone,
    effortUnit: conn.effortUnit,
    hoursPerDay: team.hoursPerDay,
    startField: conn.startField,
    endField: conn.endField,
    stateMap: { ...DEFAULT_STATE_MAP, ...Object.fromEntries(own.map((m) => [m.rawState, m.category])) },
    people: members.map((p) => ({ name: p.name, email: p.email, adoIdentity: p.adoIdentity })),
    projectUrl: projectUrl(conn),
    parentTitles: parents,
  };
}

/** Flags the team's synced items whose Task is no longer in scope; unflags those that are back. */
async function reconcile(
  ctx: SyncContext,
  { taskIds, hasAssignees }: { taskIds: number[]; hasAssignees: boolean },
): Promise<number> {
  if (!hasAssignees) return 0;
  const ours = and(eq(workItems.teamId, ctx.team.id), eq(workItems.source, 'azure_devops'));
  if (taskIds.length === 0) {
    const flagged = await ctx.org.updateWhere(
      workItems,
      and(ours, eq(workItems.isMissingFromLastImport, false)),
      { isMissingFromLastImport: true },
    );
    return flagged.length;
  }
  const present = taskIds.map(String);
  await ctx.org.updateWhere(
    workItems,
    and(ours, eq(workItems.isMissingFromLastImport, true), inArray(workItems.externalId, present)),
    { isMissingFromLastImport: false },
  );
  const flagged = await ctx.org.updateWhere(
    workItems,
    and(ours, eq(workItems.isMissingFromLastImport, false), notInArray(workItems.externalId, present)),
    { isMissingFromLastImport: true },
  );
  return flagged.length;
}

/** Ids in `all` that aren't already stored (or were flagged missing) so newly-added members pull history. */
async function missingLocalIds(ctx: SyncContext, all: number[] | null): Promise<number[]> {
  if (all === null || all.length === 0) return [];
  const stored = await ctx.org.select(
    workItems,
    and(eq(workItems.teamId, ctx.team.id), eq(workItems.source, 'azure_devops')),
  );
  const known = new Set(stored.filter((w) => !w.isMissingFromLastImport).map((w) => w.externalId));
  return all.filter((id) => !known.has(String(id)));
}

/** The Task ids to fetch, and every matching Task id when this run reconciles. */
async function queryIds(
  ctx: SyncContext,
  client: AzureDevOpsClient,
  { now, trigger, assignees }: { now: Date; trigger: SyncTrigger; assignees: readonly string[] },
) {
  const { lastSuccessAt, startField, endField } = ctx.conn;
  const changedSince =
    lastSuccessAt === null
      ? null
      : new Date(lastSuccessAt.getTime() - SYNC_OVERLAP_MINUTES * MS_PER_MINUTE).toISOString();
  const base = { assignees, startField, endField };
  const changed = await client.queryTaskIds({ ...base, changedSince });
  const shouldReconcile = trigger === 'manual' || isReconcileDue(lastSuccessAt, now);
  if (!shouldReconcile) return { changed, all: null };
  const all = changedSince === null ? changed : await client.queryTaskIds({ ...base, changedSince: null });
  return { changed, all };
}

function buildPreview(mapped: readonly MappedWorkItem[]): ImportPreview {
  return {
    people: [],
    leaves: [],
    holidays: [],
    workItems: mapped.flatMap((m) => (m.workItem ? [m.workItem] : [])),
    allocations: mapped.flatMap((m) => (m.workItem && m.allocation ? [m.allocation] : [])),
    problems: mapped.flatMap((m) => m.problems),
  };
}

function presentAfterSkips(all: number[] | null, mapped: readonly MappedWorkItem[]): number[] | null {
  if (all === null) return null;
  const skippedIds = new Set(
    mapped
      .filter((m) => m.workItem === null)
      .flatMap((m) => (m.problems[0] ? [String(m.problems[0].row)] : [])),
  );
  return all.filter((id) => !skippedIds.has(String(id)));
}

/** Fetches, maps and commits the changed Tasks, then reconciles when due. Throws `AdoError` on API failure. */
async function pull(ctx: SyncContext, opts: SyncOptions) {
  const client = clientFor(ctx.conn, opts);
  const members = await ctx.org.select(people, eq(people.teamId, ctx.team.id));
  const assignees = assigneeEmails(members);
  const { changed, all } = await queryIds(ctx, client, { now: opts.now, trigger: opts.trigger, assignees });
  const toFetch = [...new Set([...changed, ...(await missingLocalIds(ctx, all))])];
  const fields = [...new Set([...ADO_TASK_FIELDS, ctx.conn.startField, ctx.conn.endField])];
  const items = toFetch.length === 0 ? [] : await client.getWorkItems(toFetch, fields);
  const mapCtx = await mapContext(ctx, client, { items, members });
  const mapped = items.map((item) => mapWorkItem(item, mapCtx));
  const preview = buildPreview(mapped);
  const scope = { orgId: ctx.orgId, teamId: ctx.team.id, markMissing: false };
  const committed =
    preview.workItems.length === 0 ? NOTHING_COMMITTED : await commitImport(ctx.db, scope, preview);
  const presentIds = presentAfterSkips(all, mapped);
  const markedMissing =
    presentIds === null
      ? 0
      : await reconcile(ctx, { taskIds: presentIds, hasAssignees: assignees.length > 0 });
  const skipped = preview.problems.filter((p) => p.skipped).length;
  return {
    ...committed,
    markedMissing,
    skipped,
    problems: preview.problems.length,
    reconciled: all !== null,
  };
}

async function syncConnection(ctx: SyncContext, opts: SyncOptions): Promise<SyncRunResult> {
  const today = getToday(ctx.team.timezone, { now: opts.now });
  if (connectionStatus(ctx.conn, today) === 'stopped') return { status: 'skipped', reason: 'stopped' };
  const started = await startRun(ctx.db, ctx.conn, opts);
  if ('skipped' in started) return { status: 'skipped', reason: started.skipped };
  const { runId } = started;
  const t0 = performance.now();
  const finishedAt = () => new Date(opts.now.getTime() + Math.round(performance.now() - t0));
  try {
    const { problems, reconciled, ...counts } = await pull(ctx, opts);
    const outcome = counts.skipped > 0 ? 'partial' : 'ok';
    await finishRun(ctx.db, ctx.conn, {
      runId,
      end: { outcome, startedAt: opts.now, finishedAt: finishedAt(), ...counts },
    });
    return { status: outcome, runId, problems, reconciled, ...counts };
  } catch (error) {
    const errorCode = error instanceof AdoError ? error.code : 'UNEXPECTED';
    // Only the error's name for unexpected errors: driver messages can quote row values.
    if (errorCode === 'UNEXPECTED')
      (opts.log ?? logger).error('azure_devops.sync.error', {
        orgId: ctx.orgId,
        error: error instanceof Error ? error.name : typeof error,
      });
    await finishRun(ctx.db, ctx.conn, {
      runId,
      end: { outcome: 'failed', errorCode, finishedAt: finishedAt() },
    });
    return { status: 'failed', runId, errorCode };
  }
}

/**
 * Runs one sync of a team's Azure DevOps connection. Never throws for an Azure DevOps failure: that is
 * recorded on the run and returned as `failed`. Throws only when the team isn't the organisation's or the
 * database fails before a run could be recorded.
 */
export async function runAzureDevOpsSync(
  db: Database,
  scope: { orgId: string; teamId: string },
  opts: SyncOptions,
): Promise<SyncRunResult> {
  const t0 = performance.now();
  const org = scoped(scope.orgId, db);
  const [team, conn] = await Promise.all([
    resolveTeam(db, scope.orgId, scope.teamId),
    findConnection(org, scope.teamId),
  ]);
  const result: SyncRunResult = conn
    ? await syncConnection({ db, org, orgId: scope.orgId, team, conn }, opts)
    : { status: 'skipped', reason: 'no_connection' };
  (opts.log ?? logger).info('azure_devops.sync', {
    orgId: scope.orgId,
    teamId: scope.teamId,
    connectionId: conn?.id ?? null,
    trigger: opts.trigger,
    ...result,
    durationMs: Math.round(performance.now() - t0),
  });
  return result;
}
