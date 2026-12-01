// @vitest-environment jsdom
/**
 * Task 11 MSW layer: the shared `setupServer` from `src/mocks/node.ts` (started by `vitest.setup.ts`) answers
 * every `GET /api/v1/*` with the view builders' output for the November fixture, and the scenarios
 * (`empty`, `error`, `slow`) produce the states the in-memory data can't.
 */
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { leaveViewSchema } from '@/features/leave';
import { overviewViewSchema, useOverview } from '@/features/overview';
import { peopleViewSchema } from '@/features/people';
import { reportsViewSchema } from '@/features/reports';
import { settingsViewSchema } from '@/features/settings';
import { timelineViewSchema } from '@/features/timeline';
import { workItemsViewSchema } from '@/features/work-items';
import { RequestError } from '@/lib/errors';
import {
  getMockScenario,
  MOCK_SCENARIO_STORAGE_KEY,
  MOCK_SLOW_DELAY_MS,
  setMockScenario,
} from '@/mocks/scenarios';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const getJson = async (path: string) => {
  const response = await fetch(`http://localhost/api/v1/${path}`);
  return { status: response.status, body: await response.json() };
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('default scenario', () => {
  it('GET /api/v1/overview passes OverviewViewSchema with team size 6', async () => {
    const { status, body } = await getJson('overview');
    expect(status).toBe(200);
    expect(overviewViewSchema.parse(body).kpis.teamSize).toBe(6);
  });

  it('every read route returns data its schema accepts', async () => {
    const views = [
      ['timeline?person=aditiya&month=2026-11', timelineViewSchema],
      ['people', peopleViewSchema],
      ['work-items?tab=backlog', workItemsViewSchema],
      ['leave?month=2026-11', leaveViewSchema],
      ['reports?from=2026-11-01&to=2026-11-30', reportsViewSchema],
      ['settings', settingsViewSchema],
    ] as const;
    for (const [path, schema] of views) {
      const { status, body } = await getJson(path);
      expect(status, path).toBe(200);
      expect(schema.safeParse(body).success, path).toBe(true);
    }
  });

  it('answers bad parameters and unknown people like the real routes', async () => {
    expect((await getJson('work-items?tab=nope')).status).toBe(400);
    const unknown = await getJson('timeline?person=nobody');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
  });
});

describe('scenarios', () => {
  it('defaults to NEXT_PUBLIC_MOCK_SCENARIO, and localStorage wins at runtime', () => {
    expect(getMockScenario()).toBe('default');
    vi.stubEnv('NEXT_PUBLIC_MOCK_SCENARIO', 'empty');
    expect(getMockScenario()).toBe('empty');
    window.localStorage.setItem(MOCK_SCENARIO_STORAGE_KEY, 'slow');
    expect(getMockScenario()).toBe('slow');
    window.localStorage.setItem(MOCK_SCENARIO_STORAGE_KEY, 'nonsense');
    expect(getMockScenario()).toBe('empty');
    window.localStorage.removeItem(MOCK_SCENARIO_STORAGE_KEY);
  });

  it('setMockScenario stores the choice in localStorage', () => {
    setMockScenario('error');
    expect(window.localStorage.getItem(MOCK_SCENARIO_STORAGE_KEY)).toBe('error');
    expect(getMockScenario()).toBe('error');
  });

  it('error: useOverview() ends in its error state with code UNEXPECTED', async () => {
    setMockScenario('error');
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(RequestError);
    expect(result.current.error).toMatchObject({ code: 'UNEXPECTED' });
  });

  it('error: every route answers 500 { error: { code: UNEXPECTED } }', async () => {
    setMockScenario('error');
    const { status, body } = await getJson('people');
    expect(status).toBe(500);
    expect(body).toEqual({ error: { code: 'UNEXPECTED', message: expect.any(String) } });
  });

  it('empty: a team with no people or work items', async () => {
    setMockScenario('empty');
    const overview = overviewViewSchema.parse((await getJson('overview')).body);
    expect(overview.kpis.teamSize).toBe(0);
    expect(overview.teamLoad.people).toEqual([]);
    expect(overview.freeNextTwoWeeks.people).toEqual([]);
    expect(workItemsViewSchema.parse((await getJson('work-items')).body).items).toEqual([]);
  });

  it(`slow: answers after ${MOCK_SLOW_DELAY_MS} ms`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    setMockScenario('slow');
    let settled = false;
    const request = getJson('overview').then((result) => {
      settled = true;
      return result;
    });
    await vi.advanceTimersByTimeAsync(MOCK_SLOW_DELAY_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await request).status).toBe(200);
  });
});
