import { getDb } from '@/db/client';
import { env } from '@/env';
import { logger } from '@/lib/logger';
import { handleAzureDevOpsSyncCron } from '@/server/azure-devops-sync-job';

/**
 * The read-only Azure DevOps poll, every `SYNC_INTERVAL_MINUTES` (the scheduler is set up with deployment;
 * locally `pnpm sync:dev`). Public in the middleware; authorised by `CRON_SECRET`.
 */
export function GET(request: Request): Promise<Response> {
  return handleAzureDevOpsSyncCron(request, { db: getDb(), log: logger, secret: env.CRON_SECRET });
}

/** Same handler and the same secret check for a manual POST. */
export const POST = GET;
