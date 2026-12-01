import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AdoError, createAzureDevOpsClient } from '@/integrations/azure-devops/client';
import { ADO_BATCH_SIZE, OUTBOUND_TIMEOUT_MS } from '@/integrations/azure-devops/constants';
import { ADO_MOCK_ORGANIZATION_URL, ADO_MOCK_PROJECT } from '@/mocks/azure-devops/state';

import { createAdoTestServer } from './ado-test-server';

const ado = createAdoTestServer();
const TOKEN = 'test-pat-0000000000000000000000000000000000000000wxyz';
const AREA = 'Vidal International\\Frontend';
const NOVEMBER_TASKS = 11;
const RETRY_AFTER_MS = 1_000;

/** No jitter, so backoff waits are exact. */
const client = (random = () => 0) =>
  createAzureDevOpsClient(
    { organizationUrl: ADO_MOCK_ORGANIZATION_URL, project: ADO_MOCK_PROJECT, token: TOKEN },
    { random },
  );

const codeOf = async (promise: Promise<unknown>): Promise<string> => {
  try {
    await promise;
    return 'no error';
  } catch (error) {
    return error instanceof AdoError ? error.code : String(error);
  }
};

beforeAll(() => ado.server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  vi.useRealTimers();
  ado.reset();
});
afterAll(() => ado.server.close());

describe('connectionData', () => {
  it('returns who the token belongs to, sending the token as Basic auth', async () => {
    await expect(client().connectionData()).resolves.toEqual({
      displayName: 'Vikram',
      uniqueName: 'vikram@example.com',
    });
    const [request] = ado.requestsTo('/_apis/connectionData');
    const expected = `Basic ${Buffer.from(`:${TOKEN}`).toString('base64')}`;
    expect(request?.headers.get('authorization')).toBe(expected);
  });
});

describe('queryTaskIds', () => {
  it('sends WIQL for Tasks under the area path and returns their ids', async () => {
    const ids = await client().queryTaskIds({ areaPath: AREA, changedSince: null });
    expect(ids).toHaveLength(NOVEMBER_TASKS);
    const body = await ado.requestsTo('/_apis/wit/wiql')[0]!.json();
    expect(body.query).toContain("[System.WorkItemType] = 'Task'");
    expect(body.query).toContain("[System.AreaPath] UNDER 'Vidal International\\Frontend'");
    expect(body.query).not.toContain('[System.ChangedDate]');
  });

  it('adds the changedSince filter with time precision', async () => {
    ado.store.update(98324, { 'System.Title': 'Edited' }, new Date('2026-11-10T09:00:00Z'));
    const ids = await client().queryTaskIds({ areaPath: AREA, changedSince: '2026-11-10T08:00:00.000Z' });
    expect(ids).toEqual([98324]);
    const request = ado.requestsTo('/_apis/wit/wiql')[0]!;
    expect(new URL(request.url).searchParams.get('timePrecision')).toBe('true');
    const body = await request.json();
    expect(body.query).toContain("[System.ChangedDate] >= '2026-11-10T08:00:00.000Z'");
  });

  it("escapes a single quote in the area path (O'Brien)", async () => {
    const ids = await client().queryTaskIds({ areaPath: "Vidal International\\O'Brien", changedSince: null });
    expect(ids).toEqual([]);
    const body = await ado.requestsTo('/_apis/wit/wiql')[0]!.json();
    expect(body.query).toContain("[System.AreaPath] UNDER 'Vidal International\\O''Brien'");
  });

  it('refuses a changedSince that is not a timestamp, so nothing can be injected', async () => {
    await expect(client().queryTaskIds({ areaPath: AREA, changedSince: "2026' OR 1=1" })).rejects.toThrow(
      RangeError,
    );
    expect(ado.requests).toHaveLength(0);
  });
});

describe('getWorkItems', () => {
  it('fetches 450 ids in 3 calls of at most 200', async () => {
    const ids = Array.from({ length: 450 }, (_, i) => i + 1);
    await client().getWorkItems(ids, ['System.Title']);
    const calls = ado.requestsTo('/_apis/wit/workitemsbatch');
    expect(calls).toHaveLength(3);
    const sizes = await Promise.all(calls.map(async (r) => (await r.json()).ids.length));
    expect(sizes).toEqual([ADO_BATCH_SIZE, ADO_BATCH_SIZE, 50]);
  });

  it('makes no call for no ids', async () => {
    await expect(client().getWorkItems([], ['System.Title'])).resolves.toEqual([]);
    expect(ado.requests).toHaveLength(0);
  });

  it('returns the requested fields of the November Tasks', async () => {
    const [item] = await client().getWorkItems([98324], ['System.Title', 'System.State']);
    expect(item).toMatchObject({
      id: 98324,
      fields: { 'System.Title': 'New travel certificate in MVHI receipt', 'System.State': 'New' },
    });
  });

  it('throws BAD_RESPONSE when a work item has no fields', async () => {
    ado.server.use(
      http.post('*/_apis/wit/workitemsbatch', () =>
        HttpResponse.json({ count: 1, value: [{ id: 1, rev: 1 }] }),
      ),
    );
    await expect(codeOf(client().getWorkItems([1], ['System.Title']))).resolves.toBe('BAD_RESPONSE');
  });
});

describe('getIterations', () => {
  it('returns each iteration path with its dates', async () => {
    const iterations = await client().getIterations([
      'Vidal International\\Sprint 24',
      'Vidal International\\Sprint 24',
      'Vidal International\\Sprint 99',
    ]);
    expect(iterations).toEqual([
      {
        path: 'Vidal International\\Sprint 24',
        startDate: '2026-11-16T00:00:00Z',
        finishDate: '2026-11-27T00:00:00Z',
      },
    ]);
    expect(ado.requestsTo('/Sprint%2024')).toHaveLength(1);
  });
});

describe('errors and retries', () => {
  it('ado-rate-limited: waits Retry-After (1 s), then succeeds on the second attempt', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    ado.setScenario('ado-rate-limited');
    let done = false;
    const result = client()
      .connectionData()
      .finally(() => {
        done = true;
      });
    await vi.advanceTimersByTimeAsync(RETRY_AFTER_MS - 1);
    expect(done).toBe(false);
    expect(ado.requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toMatchObject({ displayName: 'Vikram' });
    expect(ado.requests).toHaveLength(2);
  });

  it('ado-unauthorized: throws UNAUTHORIZED after exactly 1 call', async () => {
    ado.setScenario('ado-unauthorized');
    await expect(codeOf(client().connectionData())).resolves.toBe('UNAUTHORIZED');
    expect(ado.requests).toHaveLength(1);
  });

  it('ado-down: retries 3 times with exponential backoff and jitter, then throws UNAVAILABLE', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    ado.setScenario('ado-down');
    const result = codeOf(client(() => 0.5).connectionData());
    // Backoff 500 ms then 1 000 ms, plus half of each as jitter: 750 + 1 500.
    await vi.advanceTimersByTimeAsync(749);
    expect(ado.requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(ado.requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1_500);
    await expect(result).resolves.toBe('UNAVAILABLE');
    expect(ado.requests).toHaveLength(3);
  });

  it('maps 403 to FORBIDDEN and 404 to NOT_FOUND without retrying', async () => {
    ado.server.use(http.get('*/_apis/connectionData', () => new HttpResponse(null, { status: 403 })));
    await expect(codeOf(client().connectionData())).resolves.toBe('FORBIDDEN');
    ado.server.use(http.get('*/_apis/connectionData', () => new HttpResponse(null, { status: 404 })));
    await expect(codeOf(client().connectionData())).resolves.toBe('NOT_FOUND');
    expect(ado.requests).toHaveLength(2);
  });

  it('treats a 203 sign-in page (how Azure DevOps answers a bad token) as UNAUTHORIZED', async () => {
    ado.server.use(
      http.get('*/_apis/connectionData', () => new HttpResponse('<html>Sign in</html>', { status: 203 })),
    );
    await expect(codeOf(client().connectionData())).resolves.toBe('UNAUTHORIZED');
  });

  it('throws RATE_LIMITED when every attempt is rate limited, honouring an HTTP-date Retry-After', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
      now: new Date('2026-11-10T10:00:00Z'),
    });
    ado.server.use(
      http.get(
        '*/_apis/connectionData',
        () =>
          new HttpResponse(null, {
            status: 429,
            headers: { 'Retry-After': 'Tue, 10 Nov 2026 10:00:02 GMT' },
          }),
      ),
    );
    const result = codeOf(client().connectionData());
    await vi.advanceTimersByTimeAsync(1_999);
    expect(ado.requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(result).resolves.toBe('RATE_LIMITED');
    expect(ado.requests).toHaveLength(3);
  });

  it(`times out after ${OUTBOUND_TIMEOUT_MS} ms and retries, then throws UNAVAILABLE`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    ado.server.use(http.get('*/_apis/connectionData', () => new Promise<never>(() => undefined)));
    const result = codeOf(client().connectionData());
    await vi.advanceTimersByTimeAsync(OUTBOUND_TIMEOUT_MS * 3 + 5_000);
    await expect(result).resolves.toBe('UNAVAILABLE');
    expect(ado.requests).toHaveLength(3);
  });

  it('throws BAD_RESPONSE for a body that is not JSON', async () => {
    ado.server.use(http.get('*/_apis/connectionData', () => new HttpResponse('oops', { status: 200 })));
    await expect(codeOf(client().connectionData())).resolves.toBe('BAD_RESPONSE');
  });

  it('never puts the token in an error message', async () => {
    ado.setScenario('ado-unauthorized');
    const error = await client()
      .connectionData()
      .catch((e: unknown) => e);
    expect(String(error)).not.toContain(TOKEN);
    expect(JSON.stringify(error)).not.toContain(TOKEN);
  });
});
