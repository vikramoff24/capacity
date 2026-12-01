import type { Database } from '@/db/client';
import { listOrganisationIds } from '@/db/organisations';
import { integrationConnections } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { runAzureDevOpsSync, type SyncOptions } from '@/integrations/azure-devops/sync';
import type { Logger } from '@/lib/logger';
import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/request-id';

import { isAuthorised } from './snapshot-job';

const HTTP_UNAUTHORIZED = 401;
const HTTP_SERVER_ERROR = 500;

export interface AzureDevOpsSyncJobDeps {
  db: Database;
  log: Logger;
  /** The clock; defaults to now. */
  now?: () => Date;
  /** Tests swap the Azure DevOps client. */
  createClient?: SyncOptions['createClient'];
}

export interface AzureDevOpsSyncCronDeps extends AzureDevOpsSyncJobDeps {
  /** `CRON_SECRET`; when unset every request is refused. */
  secret: string | undefined;
}

export interface AzureDevOpsSyncJobResult {
  teams: number;
  ok: number;
  partial: number;
  /** Runs that Azure DevOps failed (recorded on the run; a token error stops the connection). */
  failed: number;
  skipped: number;
  /** Runs that failed on our side (an unexpected error); any makes the response a 500. */
  errors: number;
}

interface TeamRun {
  orgId: string;
  teamId: string;
  now: Date;
  requestId: string;
}

const errorName = (error: unknown) => (error instanceof Error ? error.name : typeof error);

async function syncTeam(deps: AzureDevOpsSyncJobDeps, run: TeamRun, total: AzureDevOpsSyncJobResult) {
  const { orgId, teamId, now, requestId } = run;
  total.teams += 1;
  try {
    const log = deps.log.child({ requestId });
    const opts = { trigger: 'schedule' as const, now, log, createClient: deps.createClient };
    const result = await runAzureDevOpsSync(deps.db, { orgId, teamId }, opts);
    total[result.status] += 1;
    if (result.status === 'failed' && result.errorCode === 'UNEXPECTED') total.errors += 1;
  } catch (error) {
    total.errors += 1;
    deps.log.error('azure_devops.sync.team_failed', { requestId, orgId, teamId, error: errorName(error) });
  }
}

/**
 * The scheduled sync: every team with an Azure DevOps connection, in every organisation, one after another.
 * One team failing never stops the others.
 */
export async function runAzureDevOpsSyncJob(
  deps: AzureDevOpsSyncJobDeps,
  requestId: string,
): Promise<AzureDevOpsSyncJobResult> {
  const total: AzureDevOpsSyncJobResult = { teams: 0, ok: 0, partial: 0, failed: 0, skipped: 0, errors: 0 };
  const now = deps.now?.() ?? new Date();
  for (const orgId of await listOrganisationIds(deps.db)) {
    for (const conn of await scoped(orgId, deps.db).select(integrationConnections)) {
      await syncTeam(deps, { orgId, teamId: conn.teamId, now, requestId }, total);
    }
  }
  return total;
}

const errorResponse = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** `GET|POST /api/cron/azure-devops-sync`: checks `CRON_SECRET`, syncs every connected team, reports counts. */
export async function handleAzureDevOpsSyncCron(
  request: Request,
  deps: AzureDevOpsSyncCronDeps,
): Promise<Response> {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  if (!isAuthorised(request, deps.secret)) {
    deps.log.warn('azure_devops.sync.unauthorised', { requestId });
    return errorResponse(HTTP_UNAUTHORIZED, 'UNAUTHORIZED', 'Missing or invalid cron secret.');
  }
  try {
    const result = await runAzureDevOpsSyncJob(deps, requestId);
    if (result.errors === 0) return Response.json(result);
    const message = `The Azure DevOps sync failed for ${result.errors} of ${result.teams} teams.`;
    return errorResponse(HTTP_SERVER_ERROR, 'UNEXPECTED', message);
  } catch (error) {
    deps.log.error('azure_devops.sync.job_failed', { requestId, error: errorName(error) });
    return errorResponse(HTTP_SERVER_ERROR, 'UNEXPECTED', 'The Azure DevOps sync could not run.');
  }
}
