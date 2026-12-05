import { http, type HttpHandler, HttpResponse } from 'msw';
import { z } from 'zod';

import { ADO_MOCK_USER, type AdoMockWorkItem, type AzureDevOpsStore } from './state';

/**
 * MSW handlers that simulate the Azure DevOps REST API calls the client makes (connectionData, WIQL,
 * workitemsbatch) over an `AzureDevOpsStore`. Tests use them with `setupServer`; mock mode (Task 11)
 * runs them server-side from `src/mocks/node.ts`.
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

const TYPE_CLAUSE = /\[System\.WorkItemType\] = '((?:[^']|'')*)'/;
const CHANGED_CLAUSE = /\[System\.ChangedDate\] >= '((?:[^']|'')*)'/;
const NON_EMPTY_CLAUSE = /\[([A-Za-z0-9_.]+)\] <> ''/g;
const DATE_OR_OPEN_CLAUSE =
  /\(\(\[([A-Za-z0-9_.]+)\] <> '' AND \[([A-Za-z0-9_.]+)\] <> ''\) OR \(\[\1\] = '' AND \[\2\] = ''(?: AND \[System\.State\] NOT IN \(([^)]+)\))?\)\)/;
const ASSIGNED_IN_CLAUSE = /\[System\.AssignedTo\] IN \(([^)]+)\)/;
const ASSIGNED_EQ_CLAUSE = /\[System\.AssignedTo\] = '((?:[^']|'')*)'/;
const STRING_LITERAL = /'((?:[^']|'')*)'/g;

function stringLiterals(fragment: string): Set<string> {
  return new Set(
    [...fragment.matchAll(STRING_LITERAL)].map((m) => (m[1] ?? '').replaceAll("''", "'").toLowerCase()),
  );
}

function dateOrOpenFilter(query: string): { rest: string; matches: (item: AdoMockWorkItem) => boolean } {
  const match = DATE_OR_OPEN_CLAUSE.exec(query);
  if (!match?.[1] || !match[2]) return { rest: query, matches: () => true };
  const [, startField, endField, closedList] = match;
  const closed = closedList ? stringLiterals(closedList) : new Set<string>();
  return {
    rest: query.replace(match[0], ''),
    matches: (item) => {
      const hasStart = hasNonEmptyField(item, startField);
      const hasEnd = hasNonEmptyField(item, endField);
      if (hasStart && hasEnd) return true;
      if (hasStart || hasEnd) return false;
      const state = String(item.fields['System.State'] ?? '')
        .trim()
        .toLowerCase();
      return !closed.has(state);
    },
  };
}

function requiredFields(query: string): string[] {
  return [...query.matchAll(NON_EMPTY_CLAUSE)].flatMap((m) => (m[1] ? [m[1]] : []));
}

function allowedAssignees(query: string): Set<string> | null {
  const inMatch = ASSIGNED_IN_CLAUSE.exec(query);
  if (inMatch?.[1] !== undefined) {
    const values = [...inMatch[1].matchAll(STRING_LITERAL)].map((m) =>
      (m[1] ?? '').replaceAll("''", "'").toLowerCase(),
    );
    return new Set(values);
  }
  const single = wiqlValue(query, ASSIGNED_EQ_CLAUSE);
  return single === null ? null : new Set([single.toLowerCase()]);
}

function assigneeEmail(raw: unknown): string | null {
  if (typeof raw === 'string') return raw.trim().toLowerCase() || null;
  if (raw && typeof raw === 'object' && 'uniqueName' in raw && typeof raw.uniqueName === 'string') {
    return raw.uniqueName.trim().toLowerCase() || null;
  }
  return null;
}

const hasNonEmptyField = (item: AdoMockWorkItem, field: string): boolean => {
  const value = item.fields[field];
  return value !== undefined && value !== null && String(value).trim() !== '';
};

/** Ids matching the WIQL the client sends: type, dated or open-undated, assignee emails and ChangedDate. */
export function runWiql(items: AdoMockWorkItem[], query: string): number[] {
  const type = wiqlValue(query, TYPE_CLAUSE);
  const changedSince = wiqlValue(query, CHANGED_CLAUSE);
  const dateFilter = dateOrOpenFilter(query);
  const nonEmpty = requiredFields(dateFilter.rest);
  const assignees = allowedAssignees(query);
  return items
    .filter((item) => type === null || item.fields['System.WorkItemType'] === type)
    .filter(dateFilter.matches)
    .filter((item) => nonEmpty.every((field) => hasNonEmptyField(item, field)))
    .filter((item) => {
      if (assignees === null) return true;
      const email = assigneeEmail(item.fields['System.AssignedTo']);
      return email !== null && assignees.has(email);
    })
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

const connectionDataResponse = () =>
  HttpResponse.json({
    authenticatedUser: {
      providerDisplayName: ADO_MOCK_USER.displayName,
      properties: { Account: { $type: 'System.String', $value: ADO_MOCK_USER.uniqueName } },
    },
  });

const UNKNOWN_ORGS = new Set(['unknown-org', 'no-such-org']);

function orgMissing(orgParam: string | readonly string[] | undefined): Response | null {
  const name = typeof orgParam === 'string' ? decodeURIComponent(orgParam).toLowerCase() : '';
  return UNKNOWN_ORGS.has(name) ? new HttpResponse(null, { status: HTTP_NOT_FOUND }) : null;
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
    http.get(
      `${BASE}/_apis/connectionData`,
      ({ request, params }) => guard(request) ?? orgMissing(params.organization) ?? connectionDataResponse(),
    ),
    http.post(`${BASE}/_apis/wit/wiql`, async ({ request, params }) => {
      const blocked = guard(request) ?? orgMissing(params.organization);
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
    http.post(`${BASE}/_apis/wit/workitemsbatch`, async ({ request, params }) => {
      const blocked = guard(request) ?? orgMissing(params.organization);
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
  ];
}
