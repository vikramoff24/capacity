import type { z } from 'zod';

import { ERROR_CODES, MESSAGES, RequestError } from './errors';
import { logger } from './logger';
import { CURRENT_TEAM } from './query-keys';

/** Base path of the read API (engineering standards § 1). */
export const API_BASE = '/api/v1';

/**
 * The `{ error: { code, message } }` body, built on first use: zod is loaded lazily so it stays out of every
 * page's first-load JS (docs/engineering-standards.md § 5). Views do the same with their own schemas.
 */
async function errorBodySchema() {
  const { z: zod } = await import('zod');
  return zod.object({ error: zod.object({ code: zod.enum(ERROR_CODES), message: zod.string() }) });
}

export type QueryParams = Record<string, string | null | undefined>;

/** The absolute URL of a read-API path (absolute so it also works under Node and MSW in tests). */
function viewUrl(path: string, params: QueryParams): URL {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const url = new URL(`${API_BASE}/${path}`, origin);
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && !(key === 'team' && value === CURRENT_TEAM)) {
      url.searchParams.set(key, value);
    }
  }
  return url;
}

async function errorFrom(response: Response): Promise<RequestError> {
  const body = (await errorBodySchema()).safeParse(await response.json().catch(() => null));
  if (body.success) return new RequestError(body.data.error.code, body.data.error.message);
  return new RequestError('UNEXPECTED', MESSAGES.unexpected);
}

/**
 * GETs a view from `/api/v1/<path>` and parses it with the view's zod schema. A failed request throws a
 * `RequestError` with the server's code; a response that does not match the schema is logged and throws
 * `UNEXPECTED`, so it surfaces as the query's error state.
 */
export async function fetchView<T>(
  path: string,
  { params, schema }: { params: QueryParams; schema: z.ZodType<T> },
): Promise<T> {
  const response = await fetch(viewUrl(path, params), { headers: { accept: 'application/json' } });
  if (!response.ok) throw await errorFrom(response);
  const parsed = schema.safeParse(await response.json());
  if (parsed.success) return parsed.data;
  logger.error('api.response.invalid', { path, issues: parsed.error.issues.slice(0, 5) });
  throw new RequestError('UNEXPECTED', MESSAGES.unexpected);
}
