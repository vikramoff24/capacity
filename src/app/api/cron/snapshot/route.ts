import { loadEngineInput } from '@/db/load-input';
import { logger } from '@/lib/logger';
import { cronContext } from '@/server/cron-context';
import { handleSnapshotCron } from '@/server/snapshot-job';

/** Nightly snapshot (spec §6 "History"). Public in the middleware; authorised by `CRON_SECRET`. */
export async function POST(request: Request): Promise<Response> {
  const { db, secret } = await cronContext();
  return handleSnapshotCron(request, { db, loadInput: loadEngineInput, log: logger, secret });
}

/** Vercel Cron calls with GET; same handler and the same secret check. */
export const GET = POST;
