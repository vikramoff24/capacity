import { getDb } from '@/db/client';
import { loadEngineInput } from '@/db/load-input';
import { env } from '@/env';
import { logger } from '@/lib/logger';
import { handleSnapshotCron } from '@/server/snapshot-job';

/** Nightly snapshot (spec §6 "History"). Public in the middleware; authorised by `CRON_SECRET`. */
export function POST(request: Request): Promise<Response> {
  return handleSnapshotCron(request, {
    db: getDb(),
    loadInput: loadEngineInput,
    log: logger,
    secret: env.CRON_SECRET,
  });
}

/** Vercel Cron calls with GET; same handler and the same secret check. */
export const GET = POST;
