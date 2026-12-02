import { delay, http, type HttpHandler, HttpResponse, type JsonBodyType, passthrough } from 'msw';
import type { z } from 'zod';

import { AppError, type ErrorCode, HTTP_STATUS, MESSAGES } from '@/lib/errors';
import type { TeamData } from '@/lib/team-data';

import { getMockScenario, MOCK_SLOW_DELAY_MS } from '../scenarios';
import { emptyTeamData, fixtureTeamData } from './fixture';

/**
 * How the handlers answer the `default` (and, after its delay, `slow`) scenario: `fixture` builds the view from
 * the November fixture (tests, Node); `passthrough` lets the request reach the dev server's in-memory database
 * (the browser worker, so writes show up).
 */
export interface HandlerOptions {
  seeded: 'fixture' | 'passthrough';
}

export interface ViewHandlerSpec<P extends z.ZodType> {
  /** The path under `/api/v1/`. */
  path: string;
  /** The route's query-string schema (the real route's). */
  params: P;
  /** The view builder the real route runs. */
  build: (data: TeamData, params: z.output<P>) => JsonBodyType;
}

const errorJson = (code: ErrorCode, message: string) =>
  HttpResponse.json({ error: { code, message } }, { status: HTTP_STATUS[code] });

function buildResponse<P extends z.ZodType>(spec: ViewHandlerSpec<P>, request: Request, data: TeamData) {
  const params = spec.params.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.success) {
    return errorJson('INVALID_INPUT', params.error.issues[0]?.message ?? MESSAGES.invalidInput);
  }
  try {
    return HttpResponse.json(spec.build(data, params.data));
  } catch (error) {
    if (error instanceof AppError) return errorJson(error.code, error.message);
    throw error;
  }
}

/**
 * A `GET /api/v1/<path>` handler that answers like the real route under the current scenario (see
 * `scenarios.ts`): the same view builders over fixture data, the same `{ error: { code, message } }` errors.
 */
export function viewHandler<P extends z.ZodType>(spec: ViewHandlerSpec<P>) {
  return ({ seeded }: HandlerOptions): HttpHandler =>
    http.get(`*/api/v1/${spec.path}`, async ({ request }) => {
      const scenario = getMockScenario();
      if (scenario === 'error') return errorJson('UNEXPECTED', MESSAGES.unexpected);
      if (scenario === 'slow') await delay(MOCK_SLOW_DELAY_MS);
      if (scenario === 'empty') return buildResponse(spec, request, emptyTeamData());
      return seeded === 'passthrough' ? passthrough() : buildResponse(spec, request, fixtureTeamData());
    });
}
