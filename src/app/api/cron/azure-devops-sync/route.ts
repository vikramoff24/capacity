import { logger } from '@/lib/logger';
import { handleAzureDevOpsSyncCron } from '@/server/azure-devops-sync-job';
import { cronContext } from '@/server/cron-context';

/**
 * The read-only Azure DevOps poll, every `SYNC_INTERVAL_MINUTES` (the scheduler is set up with deployment;
 * locally `pnpm sync:dev`). Public in the middleware; authorised by `CRON_SECRET`.
 */
export async function GET(request: Request): Promise<Response> {
  const { db, secret } = await cronContext();
  return handleAzureDevOpsSyncCron(request, { db, log: logger, secret });
}

/** Same handler and the same secret check for a manual POST. */
export const POST = GET;
