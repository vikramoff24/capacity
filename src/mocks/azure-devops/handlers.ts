import { http, type HttpHandler, HttpResponse } from 'msw';
import { z } from 'zod';

import { ADO_MOCK_USER, type AdoMockWorkItem, type AzureDevOpsStore } from './state';

/**
 * MSW handlers that simulate the Azure DevOps REST API calls the client makes (connectionData, WIQL,
 * workitemsbatch, iteration nodes) over an `AzureDevOpsStore`. Tests use them with `setupServer`; mock mode
 * (Task 11) runs them server-side from `src/mocks/node.ts`.
 */
export const ADO_SCENARIOS = ['ado-ok', 'ado-unauthorized', 'ado-rate-limited', 'ado-down'] as const;
export type AdoScenario = (typeof ADO_SCENARIOS)[number];
export const ADO_MOCK_RETRY_AFTER_SECONDS = 1;

const BASE = 'https://dev.azure.com/:organization';
const MAX_BATCH_IDS = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVICE_UNAVAILABLE = 503;

const wiqlBodySchema = z.object({ query: z.string() });
const batchBodySchema = z.object({ ids: z.array(z.number().int()), fields: z.array(z.string()).optional() });

/** The value of a WIQL string literal after `[field] <op> '…'`, with doubled quotes undone. */
function wiqlValue(query: string, clause: RegExp): string | null {
  const match = clause.exec(query);
  return match?.[1] === undefined ? null : match[1].replaceAll("''", "'");
}

const AREA_CLAUSE = /\[System\.AreaPath\] UNDER '((?:[^']|'')*)'/;
const TYPE_CLAUSE = /\[System\.WorkItemType\] = '((?:[^']|'')*)'/;
const CHANGED_CLAUSE = /\[System\.ChangedDate\] >= '((?:[^']|'')*)'/;

const isUnder = (path: unknown, area: string): boolean => {
  if (typeof path !== 'string') return false;
  const [p, a] = [path.toLowerCase(), area.toLowerCase()];
  return p === a || p.startsWith(`${a}\\`);
};

/** Ids matching the WIQL the client sends: type, area path `UNDER` and an optional `ChangedDate >=`. */
export function runWiql(items: AdoMockWorkItem[], query: string): number[] {
  const area = wiqlValue(query, AREA_CLAUSE) ?? '';
  const type = wiqlValue(query, TYPE_CLAUSE);
  const changedSince = wiqlValue(query, CHANGED_CLAUSE);
  return items
    .filter((item) => type === null || item.fields['System.WorkItemType'] === type)
    .filter((item) => isUnder(item.fields['System.AreaPath'], area))
    .filter(
      (item) =>
        changedSince === null ||
        Date.parse(String(item.fields['System.ChangedDate'])) >= Date.parse(changedSince),
    )
    .map((item) => item.id);
}

const pick = (fields: Record<string, unknown>, names: string[] | undefined) =>
  names === undefined
    ? fields
    : Object.fromEntries(names.filter((n) => n in fields).map((n) => [n, fields[n]]));

const workItemUrl = (request: Request, id: number) =>
  `${new URL(request.url).origin}/_apis/wit/workItems/${id}`;

/** The response a scenario forces before the real handler runs, or `null` to let it answer. */
function scenarioGuard(scenario: () => AdoScenario) {
  let justRateLimited = false;
  return (request: Request): Response | null => {
    if (!request.headers.get('authorization')?.startsWith('Basic ')) {
      return new HttpResponse(null, { status: HTTP_UNAUTHORIZED });
    }
    const current = scenario();
    switch (current) {
      case 'ado-unauthorized':
        return new HttpResponse(null, { status: HTTP_UNAUTHORIZED });
      case 'ado-down':
        return new HttpResponse(null, { status: HTTP_SERVICE_UNAVAILABLE });
      case 'ado-rate-limited':
        // Every call is rate limited once, then answered: the client's retry is exercised each time.
        justRateLimited = !justRateLimited;
        return justRateLimited
          ? new HttpResponse(null, {
              status: HTTP_TOO_MANY_REQUESTS,
              headers: { 'Retry-After': String(ADO_MOCK_RETRY_AFTER_SECONDS) },
            })
          : null;
      case 'ado-ok':
        justRateLimited = false;
        return null;
    }
  };
}

const badRequest = (message: string) => HttpResponse.json({ message }, { status: HTTP_BAD_REQUEST });

/** The node segments after `/classificationnodes/Iterations/`, decoded. */
const iterationSegments = (request: Request): string[] =>
  (new URL(request.url).pathname.split('/classificationnodes/Iterations/')[1] ?? '')
    .split('/')
    .map(decodeURIComponent);

const connectionDataResponse = () =>
  HttpResponse.json({
    authenticatedUser: {
      providerDisplayName: ADO_MOCK_USER.displayName,
      properties: { Account: { $type: 'System.String', $value: ADO_MOCK_USER.uniqueName } },
    },
  });

/** The iteration node for the path after `/Iterations/`, as Azure DevOps returns it, or 404. */
function iterationResponse(store: AzureDevOpsStore, request: Request): Response {
  const wanted = iterationSegments(request).join('\\');
  const iteration = store.iterations().find((i) => i.path.split('\\').slice(1).join('\\') === wanted);
  if (!iteration) return new HttpResponse(null, { status: HTTP_NOT_FOUND });
  return HttpResponse.json({
    name: wanted.split('\\').at(-1),
    structureType: 'iteration',
    path: `\\${iteration.path.replace('\\', '\\Iteration\\')}`,
    attributes: { startDate: iteration.startDate, finishDate: iteration.finishDate },
  });
}

/**
 * The simulated Azure DevOps API over `store`. `scenario` is fixed or read on every request (so a test or the
 * mock banner can switch it at runtime).
 */
export function createAzureDevOpsHandlers(
  store: AzureDevOpsStore,
  scenario: AdoScenario | (() => AdoScenario) = 'ado-ok',
): HttpHandler[] {
  const guard = scenarioGuard(typeof scenario === 'function' ? scenario : () => scenario);
  return [
    http.get(`${BASE}/_apis/connectionData`, ({ request }) => guard(request) ?? connectionDataResponse()),
    http.post(`${BASE}/:project/_apis/wit/wiql`, async ({ request }) => {
      const blocked = guard(request);
      if (blocked) return blocked;
      const body = wiqlBodySchema.safeParse(await request.json());
      if (!body.success) return badRequest('A WIQL query is required.');
      const ids = runWiql(store.list(), body.data.query);
      return HttpResponse.json({
        queryType: 'flat',
        asOf: new Date().toISOString(),
        workItems: ids.map((id) => ({ id, url: workItemUrl(request, id) })),
      });
    }),
    http.post(`${BASE}/:project/_apis/wit/workitemsbatch`, async ({ request }) => {
      const blocked = guard(request);
      if (blocked) return blocked;
      const body = batchBodySchema.safeParse(await request.json());
      if (!body.success || body.data.ids.length > MAX_BATCH_IDS) {
        return badRequest(`Between 1 and ${MAX_BATCH_IDS} ids are required.`);
      }
      const value = body.data.ids.map((id) => {
        const item = store.get(id);
        if (!item) return null;
        return {
          id,
          rev: item.rev,
          fields: pick(item.fields, body.data.fields),
          url: workItemUrl(request, id),
        };
      });
      return HttpResponse.json({ count: value.length, value });
    }),
    http.get(
      `${BASE}/:project/_apis/wit/classificationnodes/Iterations/*`,
      ({ request }) => guard(request) ?? iterationResponse(store, request),
    ),
  ];
}
