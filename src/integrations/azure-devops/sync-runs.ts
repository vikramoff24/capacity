/**
 * `sync_runs` bookkeeping and the no-overlap lock (plan Task 13). A run row is written when a run starts, with
 * `finished_at` null and the outcome `failed` until it finishes (so a crashed run reads as failed); it holds
 * the lock until it finishes or `SYNC_LOCK_MINUTES` pass.
 */
import { and, eq, gt, isNull } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { integrationConnections, type SYNC_OUTCOMES, type SYNC_TRIGGERS, syncRuns } from '@/db/schema';
import { scoped } from '@/db/scoped';

import type { ConnectionRow } from './connection-store';
import { ADO_STOPPING_ERRORS, MS_PER_MINUTE, SYNC_LOCK_MINUTES } from './constants';

export type SyncTrigger = (typeof SYNC_TRIGGERS)[number];
export type SyncOutcome = (typeof SYNC_OUTCOMES)[number];
export type SkipReason = 'no_connection' | 'stopped' | 'running';

export type RunStart = { runId: string } | { skipped: SkipReason };

/**
 * Starts a run unless the connection is stopped or another run holds the lock. Runs in one transaction that
 * first writes the connection row: that row lock makes a concurrent start wait until this one has committed
 * its run row, so of two runs started together exactly one goes ahead.
 */
export async function startRun(
  db: Database,
  conn: ConnectionRow,
  opts: { trigger: SyncTrigger; now: Date },
): Promise<RunStart> {
  return db.transaction(async (tx) => {
    const org = scoped(conn.organisationId, tx);
    // A write that changes nothing (the provider never changes) only to take the row lock.
    const [locked] = await org.update(integrationConnections, conn.id, { provider: conn.provider });
    if (!locked) return { skipped: 'no_connection' };
    if (locked.status === 'stopped') return { skipped: 'stopped' };
    const lockedSince = new Date(opts.now.getTime() - SYNC_LOCK_MINUTES * MS_PER_MINUTE);
    const running = await org.select(
      syncRuns,
      and(
        eq(syncRuns.connectionId, conn.id),
        isNull(syncRuns.finishedAt),
        gt(syncRuns.startedAt, lockedSince),
      ),
    );
    if (running.length > 0) return { skipped: 'running' };
    const [run] = await org.insert(syncRuns, [
      { connectionId: conn.id, startedAt: opts.now, trigger: opts.trigger, outcome: 'failed' },
    ]);
    if (!run) throw new Error('The sync run could not be recorded');
    return { runId: run.id };
  });
}

export interface RunCounts {
  created: number;
  updated: number;
  markedMissing: number;
  skipped: number;
}

export type RunEnd =
  | ({ outcome: Exclude<SyncOutcome, 'failed'>; startedAt: Date; finishedAt: Date } & RunCounts)
  | { outcome: 'failed'; errorCode: string; finishedAt: Date };

/** The connection after a run: a success moves `last_success_at`; a token error stops the connection. */
function connectionPatch(end: RunEnd) {
  if (end.outcome !== 'failed') return { lastSuccessAt: end.startedAt, lastErrorCode: null };
  const stops = ADO_STOPPING_ERRORS.includes(end.errorCode);
  return stops
    ? { status: 'stopped' as const, lastErrorCode: end.errorCode }
    : { lastErrorCode: end.errorCode };
}

/** Finishes the run row and updates the connection, together. */
export async function finishRun(
  db: Database,
  conn: ConnectionRow,
  run: { runId: string; end: RunEnd },
): Promise<void> {
  const { end } = run;
  await db.transaction(async (tx) => {
    const org = scoped(conn.organisationId, tx);
    const counts = end.outcome === 'failed' ? { errorCode: end.errorCode } : runCounts(end);
    await org.update(syncRuns, run.runId, { outcome: end.outcome, finishedAt: end.finishedAt, ...counts });
    await org.update(integrationConnections, conn.id, connectionPatch(end));
  });
}

const runCounts = ({ created, updated, markedMissing, skipped }: RunCounts): RunCounts => ({
  created,
  updated,
  markedMissing,
  skipped,
});
