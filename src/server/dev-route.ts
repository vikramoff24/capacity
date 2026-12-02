import type { z } from 'zod';

import { type ErrorCode, HTTP_STATUS, MESSAGES } from '@/lib/errors';

/**
 * Helpers for the mock-only `/api/dev/*` routes (reset, edit a simulated Azure DevOps ticket, nudge a work
 * item). In live mode each of them answers 404, as if it did not exist.
 */
export const errorResponse = (code: ErrorCode, message: string): Response =>
  Response.json({ error: { code, message } }, { status: HTTP_STATUS[code] });

export const devRouteNotFound = (): Response => errorResponse('NOT_FOUND', 'Not found.');

/** A dynamic route's `params` (Next.js 15 passes them as a promise). */
export interface IdRouteContext {
  params: Promise<{ id: string }>;
}

/** The request's JSON body parsed with `schema`, or a 400 response. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: Response }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return { ok: true, data: parsed.data };
  const message = parsed.error.issues[0]?.message ?? MESSAGES.invalidInput;
  return { ok: false, response: errorResponse('INVALID_INPUT', message) };
}
