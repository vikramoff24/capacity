import type { z } from 'zod';

import { getDb } from '@/db/client';
import { AppError, type ErrorCode, HTTP_STATUS, MESSAGES } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/request-id';

import { requireOrg } from './auth';
import type { ViewContext } from './view-loaders';

export interface ViewRouteSpec<P extends z.ZodType, V> {
  /** Parses the query string (`?team=&month=` …). */
  params: P;
  /** The view model's schema; the response is validated with it before it is sent. */
  schema: z.ZodType<V>;
  load: (ctx: ViewContext, params: z.output<P>) => Promise<V>;
}

const errorResponse = (code: ErrorCode, message: string, requestId: string) =>
  Response.json(
    { error: { code, message } },
    { status: HTTP_STATUS[code], headers: { [REQUEST_ID_HEADER]: requestId } },
  );

/**
 * A `GET /api/v1/<view>` handler (engineering standards § 1): `requireOrg()` → parse the query with
 * `params` → load the view for that organisation → validate it with `schema` → JSON. Errors come back as
 * `{ error: { code, message } }` with the matching status; anything unexpected is logged and is a 500.
 */
export function viewRoute<P extends z.ZodType, V>(spec: ViewRouteSpec<P, V>) {
  return async function GET(request: Request): Promise<Response> {
    const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
    const { orgId, clerkUserId } = await requireOrg();
    const log = logger.child({ requestId, orgId });
    const params = spec.params.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!params.success) {
      return errorResponse(
        'INVALID_INPUT',
        params.error.issues[0]?.message ?? MESSAGES.invalidInput,
        requestId,
      );
    }
    try {
      const view = spec.schema.parse(await spec.load({ db: getDb(), orgId, clerkUserId }, params.data));
      return Response.json(view, { headers: { [REQUEST_ID_HEADER]: requestId } });
    } catch (error) {
      if (error instanceof AppError) return errorResponse(error.code, error.message, requestId);
      log.error('view.failed', { path: new URL(request.url).pathname, error });
      return errorResponse('UNEXPECTED', MESSAGES.unexpected, requestId);
    }
  };
}
