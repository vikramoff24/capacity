import { z } from 'zod';

import {
  ADO_API_VERSION,
  ADO_BACKOFF_BASE_MS,
  ADO_BATCH_SIZE,
  ADO_MAX_ATTEMPTS,
  ADO_TASK_TYPE,
  MS_PER_SECOND,
  OUTBOUND_TIMEOUT_MS,
} from './constants';
import {
  connectionDataSchema,
  iterationNodeSchema,
  wiqlResponseSchema,
  workItemsBatchSchema,
} from './schemas';
import type {
  AdoClientDeps,
  AdoConnectionConfig,
  AdoErrorCode,
  AdoIteration,
  AdoWorkItem,
  AzureDevOpsClient,
} from './types';

/** A failed Azure DevOps call. `message` is safe to log and never contains the token. */
export class AdoError extends Error {
  readonly code: AdoErrorCode;
  readonly status: number | null;

  constructor(code: AdoErrorCode, message: string, status: number | null = null) {
    super(message);
    this.name = 'AdoError';
    this.code = code;
    this.status = status;
  }
}

interface AdoRequest<T> {
  url: string;
  method: 'GET' | 'POST';
  body?: unknown;
  schema: z.ZodType<T>;
}

interface Context {
  fetch: typeof fetch;
  random: () => number;
  timeoutMs: number;
  authorization: string;
}

type Attempt = { ok: true; text: string } | { ok: false; error: AdoError; retryAfterMs: number | null };

const HTTP_NON_AUTHORITATIVE = 203;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_CLIENT_ERROR = 400;
const HTTP_SERVER_ERROR = 500;
const RETRYABLE: readonly AdoErrorCode[] = ['RATE_LIMITED', 'UNAVAILABLE'];
const DATETIME = z.iso.datetime({ offset: true });

/** The error code for an HTTP status, `null` for success. A 203 is the sign-in page Azure DevOps sends for a bad token. */
function codeForStatus(status: number): AdoErrorCode | null {
  if (status === HTTP_NON_AUTHORITATIVE || status === HTTP_UNAUTHORIZED) return 'UNAUTHORIZED';
  if (status === HTTP_FORBIDDEN) return 'FORBIDDEN';
  if (status === HTTP_NOT_FOUND) return 'NOT_FOUND';
  if (status === HTTP_TOO_MANY_REQUESTS) return 'RATE_LIMITED';
  if (status >= HTTP_SERVER_ERROR) return 'UNAVAILABLE';
  if (status >= HTTP_CLIENT_ERROR) return 'BAD_RESPONSE';
  return null;
}

/** `Retry-After` as milliseconds to wait: delta-seconds or an HTTP date; `null` when absent or unreadable. */
export function retryAfterMs(header: string | null, now = Date.now()): number | null {
  if (header === null || header.trim() === '') return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * MS_PER_SECOND);
  const at = Date.parse(header);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/** Exponential backoff with jitter: base × 2^(attempt−1), plus up to as much again at random. */
function backoffMs(attempt: number, random: () => number): number {
  const exponential = ADO_BACKOFF_BASE_MS * 2 ** (attempt - 1);
  return exponential + Math.floor(random() * exponential);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function attemptOnce<T>(ctx: Context, req: AdoRequest<T>): Promise<Attempt> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
  try {
    const response = await ctx.fetch(req.url, {
      method: req.method,
      headers: {
        Authorization: ctx.authorization,
        Accept: 'application/json',
        ...(req.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
      signal: controller.signal,
    });
    const text = await response.text();
    const code = codeForStatus(response.status);
    if (code === null) return { ok: true, text };
    const error = new AdoError(code, `Azure DevOps answered ${response.status}`, response.status);
    return { ok: false, error, retryAfterMs: retryAfterMs(response.headers.get('retry-after')) };
  } catch {
    const error = new AdoError('UNAVAILABLE', 'Azure DevOps did not answer in time or could not be reached');
    return { ok: false, error, retryAfterMs: null };
  } finally {
    clearTimeout(timer);
  }
}

function parseBody<T>(text: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AdoError('BAD_RESPONSE', 'Azure DevOps answered with something that is not JSON');
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return parsed.data;
  const where = parsed.error.issues.map((issue) => issue.path.join('.') || '(root)').join(', ');
  throw new AdoError('BAD_RESPONSE', `Unexpected Azure DevOps response at ${where}`);
}

/** Sends a request, retrying timeouts, 429 and 5xx up to `ADO_MAX_ATTEMPTS` times; other errors throw at once. */
async function send<T>(ctx: Context, req: AdoRequest<T>, attempt = 1): Promise<T> {
  const outcome = await attemptOnce(ctx, req);
  if (outcome.ok) return parseBody(outcome.text, req.schema);
  if (!RETRYABLE.includes(outcome.error.code) || attempt >= ADO_MAX_ATTEMPTS) throw outcome.error;
  await sleep(outcome.retryAfterMs ?? backoffMs(attempt, ctx.random));
  return send(ctx, req, attempt + 1);
}

/** A WIQL string literal: single quotes doubled, so a value can never end the literal. */
export const wiqlString = (value: string): string => `'${value.replaceAll("'", "''")}'`;

/** The WIQL for Task ids under an area path, optionally only those changed since a timestamp. */
export function buildTaskQuery(params: { areaPath: string; changedSince: string | null }): string {
  const clauses = [
    '[System.TeamProject] = @project',
    `[System.WorkItemType] = ${wiqlString(ADO_TASK_TYPE)}`,
    `[System.AreaPath] UNDER ${wiqlString(params.areaPath)}`,
  ];
  if (params.changedSince !== null) {
    if (!DATETIME.safeParse(params.changedSince).success) {
      throw new RangeError('changedSince must be an ISO timestamp');
    }
    clauses.push(`[System.ChangedDate] >= ${wiqlString(new Date(params.changedSince).toISOString())}`);
  }
  return `SELECT [System.Id] FROM WorkItems WHERE ${clauses.join(' AND ')} ORDER BY [System.Id]`;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/** The node path under `Iterations/` for an iteration path: the leading project name is dropped. */
function iterationNodePath(path: string, project: string): string {
  const segments = path.split('\\').filter((s) => s !== '');
  const rest = segments[0] === project ? segments.slice(1) : segments;
  return rest.map(encodeURIComponent).join('/');
}

/**
 * A read-only Azure DevOps REST client for one organisation and project. Every call has a timeout, retries per
 * the integration rules and zod-parses the response; failures throw `AdoError`.
 */
export function createAzureDevOpsClient(
  config: AdoConnectionConfig,
  deps: AdoClientDeps = {},
): AzureDevOpsClient {
  const ctx: Context = {
    fetch: deps.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    random: deps.random ?? Math.random,
    timeoutMs: deps.timeoutMs ?? OUTBOUND_TIMEOUT_MS,
    authorization: `Basic ${Buffer.from(`:${config.token}`).toString('base64')}`,
  };
  const orgUrl = config.organizationUrl.replace(/\/+$/, '');
  const projectUrl = `${orgUrl}/${encodeURIComponent(config.project)}/_apis/wit`;
  const version = `api-version=${ADO_API_VERSION}`;

  const iteration = async (path: string): Promise<AdoIteration | null> => {
    const url = `${projectUrl}/classificationnodes/Iterations/${iterationNodePath(path, config.project)}?${version}`;
    try {
      const node = await send(ctx, { url, method: 'GET', schema: iterationNodeSchema });
      return {
        path,
        startDate: node.attributes?.startDate ?? null,
        finishDate: node.attributes?.finishDate ?? null,
      };
    } catch (error) {
      if (error instanceof AdoError && error.code === 'NOT_FOUND') return null;
      throw error;
    }
  };

  return {
    connectionData: async () => {
      const url = `${orgUrl}/_apis/connectionData`;
      const data = await send(ctx, { url, method: 'GET', schema: connectionDataSchema });
      const user = data.authenticatedUser;
      return { displayName: user.providerDisplayName, uniqueName: user.properties?.Account?.$value ?? '' };
    },
    queryTaskIds: async (params) => {
      const query = buildTaskQuery(params);
      const url = `${projectUrl}/wiql?${version}&timePrecision=true`;
      const result = await send(ctx, { url, method: 'POST', body: { query }, schema: wiqlResponseSchema });
      return result.workItems.map((w) => w.id);
    },
    getWorkItems: async (ids, fields) => {
      const items: AdoWorkItem[] = [];
      for (const batch of chunk(ids, ADO_BATCH_SIZE)) {
        const body = { ids: batch, fields, errorPolicy: 'omit' };
        const url = `${projectUrl}/workitemsbatch?${version}`;
        const result = await send(ctx, { url, method: 'POST', body, schema: workItemsBatchSchema });
        for (const item of result.value) {
          if (item) items.push({ id: item.id, rev: item.rev, fields: item.fields, url: item.url ?? null });
        }
      }
      return items;
    },
    getIterations: async (paths) => {
      const found = await Promise.all([...new Set(paths)].map(iteration));
      return found.filter((i): i is AdoIteration => i !== null);
    },
  };
}
