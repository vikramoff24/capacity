import { timingSafeEqual } from 'node:crypto';

import type { Database } from '@/db/client';
import { listOrganisationIds } from '@/db/organisations';
import type { LoadEngineInput } from '@/db/period-source';
import { teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { writeSnapshots } from '@/db/snapshots';
import { snapshotRows } from '@/engine/snapshot';
import type { ISODate } from '@/engine/types';
import type { Logger } from '@/lib/logger';
import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/request-id';
import { getToday, previousDay } from '@/lib/today';

const HTTP_UNAUTHORIZED = 401;
const HTTP_SERVER_ERROR = 500;
const BEARER = 'Bearer ';

export interface SnapshotJobDeps {
  db: Database;
  loadInput: LoadEngineInput;
  log: Logger;
  /** The clock; defaults to now. */
  now?: () => Date;
  /** Overrides the clock; defaults to `APP_TODAY`. */
  appToday?: string;
}

export interface SnapshotCronDeps extends SnapshotJobDeps {
  /** `CRON_SECRET`; when unset every request is refused. */
  secret: string | undefined;
}

interface OrgResult {
  teams: number;
  rows: number;
  dates: ISODate[];
}

/** Snapshots yesterday (in each team's timezone) for every team of one organisation. */
async function snapshotOrganisation(deps: SnapshotJobDeps, orgId: string): Promise<OrgResult> {
  const { db, loadInput } = deps;
  const result: OrgResult = { teams: 0, rows: 0, dates: [] };
  for (const team of await scoped(orgId, db).select(teams)) {
    const today = getToday(team.timezone, { now: deps.now?.(), appToday: deps.appToday });
    const date = previousDay(today);
    const input = await loadInput({ db, orgId, teamId: team.id, today: date });
    result.rows += await writeSnapshots(db, orgId, snapshotRows(input, date));
    result.teams += 1;
    if (!result.dates.includes(date)) result.dates.push(date);
  }
  return result;
}

export interface SnapshotJobResult {
  organisations: number;
  teams: number;
  rows: number;
  failed: number;
}

/**
 * The nightly job: for every organisation, store yesterday's snapshot rows. One organisation failing is
 * logged and does not stop the others. Logs one line per organisation, never anything secret.
 */
export async function runSnapshotJob(deps: SnapshotJobDeps, requestId: string): Promise<SnapshotJobResult> {
  const total: SnapshotJobResult = { organisations: 0, teams: 0, rows: 0, failed: 0 };
  for (const orgId of await listOrganisationIds(deps.db)) {
    total.organisations += 1;
    try {
      const done = await snapshotOrganisation(deps, orgId);
      total.teams += done.teams;
      total.rows += done.rows;
      deps.log.info('snapshot.organisation.done', { requestId, orgId, ...done });
    } catch (error) {
      total.failed += 1;
      deps.log.error('snapshot.organisation.failed', { requestId, orgId, error });
    }
  }
  return total;
}

/** True when the request carries `Authorization: Bearer <secret>` (compared in constant time). */
export function isAuthorised(request: Request, secret: string | undefined): boolean {
  const header = request.headers.get('authorization');
  if (!secret || !header?.startsWith(BEARER)) return false;
  const given = Buffer.from(header.slice(BEARER.length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const errorResponse = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** `POST /api/cron/snapshot`: checks `CRON_SECRET`, runs the job and reports its counts. */
export async function handleSnapshotCron(request: Request, deps: SnapshotCronDeps): Promise<Response> {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  if (!isAuthorised(request, deps.secret)) {
    deps.log.warn('snapshot.unauthorised', { requestId });
    return errorResponse(HTTP_UNAUTHORIZED, 'UNAUTHORIZED', 'Missing or invalid cron secret.');
  }
  const result = await runSnapshotJob(deps, requestId);
  if (result.failed > 0) {
    return errorResponse(
      HTTP_SERVER_ERROR,
      'SNAPSHOT_FAILED',
      `Snapshots failed for ${result.failed} of ${result.organisations} organisations.`,
    );
  }
  return Response.json(result);
}
