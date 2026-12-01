import { z } from 'zod';

import { type Database, getDb } from '@/db/client';
import { type ActionResult, AppError, fail, MESSAGES, ok } from '@/lib/errors';
import { type Logger, logger } from '@/lib/logger';

import { requireOrg } from './auth';

/** What every action handler gets: the database, the signed-in user's organisation and a bound logger. */
export interface ActionContext {
  db: Database;
  orgId: string;
  clerkUserId: string;
  log: Logger;
}

/** Postgres error codes that mean the input broke a constraint rather than the server failing. */
const PG_CONFLICT = new Set(['23505']);
const PG_INVALID = new Set(['23503', '23514', '22P02', '22007', '22008']);

function pgCode(error: unknown): string | undefined {
  const direct = z.object({ code: z.string() }).safeParse(error);
  if (direct.success) return direct.data.code;
  const nested = z.object({ cause: z.object({ code: z.string() }) }).safeParse(error);
  return nested.success ? nested.data.cause.code : undefined;
}

function toFailure(error: unknown, log: Logger): ActionResult<never> {
  if (error instanceof AppError) return fail(error.code, error.message);
  const code = pgCode(error);
  if (code !== undefined && PG_CONFLICT.has(code)) {
    return fail('CONFLICT', 'That already exists. Refresh and try again.');
  }
  if (code !== undefined && PG_INVALID.has(code)) return fail('INVALID_INPUT', MESSAGES.invalidInput);
  log.error('action.failed', { error });
  return fail('UNEXPECTED', MESSAGES.unexpected);
}

/**
 * The start of every server action (engineering standards § 1): `requireOrg()` → parse `input` with
 * `schema` → run `handler` with the organisation's context. Returns `{ ok, data }` or `{ ok: false, code,
 * message }` and never throws to the client (a signed-out user is still redirected by `requireOrg`).
 */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  handler: (ctx: ActionContext, data: z.output<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  const { orgId, clerkUserId } = await requireOrg();
  const log = logger.child({ orgId });
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return fail('INVALID_INPUT', parsed.error.issues[0]?.message ?? MESSAGES.invalidInput);
  }
  try {
    return ok(await handler({ db: getDb(), orgId, clerkUserId, log }, parsed.data));
  } catch (error) {
    return toFailure(error, log);
  }
}
