/**
 * The read-only Azure DevOps polling sync (design doc §8, plan Task 13). Each run, for one team's connection:
 * 1. skips when the connection is stopped or another run holds the lock (`sync-runs.ts`);
 * 2. fetches the Tasks changed since the last success (less `SYNC_OVERLAP_MINUTES`), maps them with the CSV
 *    import's rules and upserts them in one transaction through `commitImport` (app-owned fields kept);
 * 3. on the first successful run of each `RECONCILE_INTERVAL_MINUTES` window, flags the team's synced items
 *    whose Task left the area path (`missing_from_last_import`, never deleted) and unflags any that are back;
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
import { iterationDateMap, mapWorkItem, type MapWorkItemContext } from './map-work-item';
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

/** Dates of the iterations of Tasks that have neither date, when the connection uses iteration dates. */
async function iterationDates(ctx: SyncContext, client: AzureDevOpsClient, items: AdoWorkItem[]) {
  if (!ctx.conn.useIterationDates) return new Map();
  const undated = items.filter((i) => !i.fields[ctx.conn.startField] && !i.fields[ctx.conn.endField]);
  const paths = undated.flatMap((i) => {
    const path = i.fields['System.IterationPath'];
    return typeof path === 'string' ? [path] : [];
  });
  return paths.length === 0 ? new Map() : iterationDateMap(await client.getIterations(paths));
}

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
  items: AdoWorkItem[],
): Promise<MapWorkItemContext> {
  const { conn, team, org } = ctx;
  const [iterations, parents, members, own] = await Promise.all([
    iterationDates(ctx, client, items),
    parentTitles(client, items),
    org.select(people, eq(people.teamId, team.id)),
    org.select(stateMappings),
  ]);
  return {
    timezone: team.timezone,
    effortUnit: conn.effortUnit,
    hoursPerDay: team.hoursPerDay,
    startField: conn.startField,
    endField: conn.endField,
    iterationDates: iterations,
    stateMap: { ...DEFAULT_STATE_MAP, ...Object.fromEntries(own.map((m) => [m.rawState, m.category])) },
    people: members.map((p) => ({ name: p.name, email: p.email, adoIdentity: p.adoIdentity })),
    projectUrl: projectUrl(conn),
    parentTitles: parents,
  };
}

/** Flags the team's synced items whose Task is no longer in the area path; unflags those that are back. */
async function reconcile(ctx: SyncContext, taskIds: number[]): Promise<number> {
  // Like an empty CSV import, an empty area flags nothing: more likely a wrong area path than no work at all.
  if (taskIds.length === 0) return 0;
  const present = taskIds.map(String);
  const ours = and(eq(workItems.teamId, ctx.team.id), eq(workItems.source, 'azure_devops'));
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

/** The Task ids to fetch, and every Task id in the area when this run reconciles. */
async function queryIds(ctx: SyncContext, client: AzureDevOpsClient, now: Date) {
  const { areaPath, lastSuccessAt } = ctx.conn;
  const changedSince =
    lastSuccessAt === null
      ? null
      : new Date(lastSuccessAt.getTime() - SYNC_OVERLAP_MINUTES * MS_PER_MINUTE).toISOString();
  const changed = await client.queryTaskIds({ areaPath, changedSince });
  if (!isReconcileDue(lastSuccessAt, now)) return { changed, all: null };
  const all = changedSince === null ? changed : await client.queryTaskIds({ areaPath, changedSince: null });
  return { changed, all };
}

/** Fetches, maps and commits the changed Tasks, then reconciles when due. Throws `AdoError` on API failure. */
async function pull(ctx: SyncContext, opts: SyncOptions) {
  const client = clientFor(ctx.conn, opts);
  const { changed, all } = await queryIds(ctx, client, opts.now);
  const fields = [...new Set([...ADO_TASK_FIELDS, ctx.conn.startField, ctx.conn.endField])];
  const items = changed.length === 0 ? [] : await client.getWorkItems(changed, fields);
  const mapCtx = await mapContext(ctx, client, items);
  const mapped = items.map((item) => mapWorkItem(item, mapCtx));
  const preview: ImportPreview = {
    people: [],
    leaves: [],
    holidays: [],
    workItems: mapped.map((m) => m.workItem),
    allocations: mapped.flatMap((m) => (m.allocation ? [m.allocation] : [])),
    problems: mapped.flatMap((m) => m.problems),
  };
  const scope = { orgId: ctx.orgId, teamId: ctx.team.id, markMissing: false };
  const committed = items.length === 0 ? NOTHING_COMMITTED : await commitImport(ctx.db, scope, preview);
  const markedMissing = all === null ? 0 : await reconcile(ctx, all);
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
