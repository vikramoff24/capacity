import { getDb } from '@/db/client';
import type { LoadEngineInput } from '@/db/period-source';
import { env } from '@/env';
import { logger } from '@/lib/logger';
import { handleSnapshotCron } from '@/server/snapshot-job';

/**
 * Stand-in until Task 10 adds `loadEngineInput(db, orgId, teamId, today)` in `src/db/load-input.ts`:
 * replace this with it. Until then every organisation fails (logged, 500), and nothing is written.
 */
const loadInput: LoadEngineInput = () =>
  Promise.reject(new Error('loadEngineInput is not available yet (Task 10)'));

/** Nightly snapshot (spec §6 "History"). Public in the middleware; authorised by `CRON_SECRET`. */
export function POST(request: Request): Promise<Response> {
  return handleSnapshotCron(request, { db: getDb(), loadInput, log: logger, secret: env.CRON_SECRET });
}

/** Vercel Cron calls with GET; same handler and the same secret check. */
export const GET = POST;
