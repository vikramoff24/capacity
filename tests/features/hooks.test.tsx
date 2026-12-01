// @vitest-environment jsdom
/**
 * Task 10 query and mutation hooks with a test QueryClient. The network is served by a local MSW
 * `setupServer` handler (Task 11 moves these handlers to `src/mocks/`); server actions are mocked.
 */
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { TeamProvider } from '@/components/team-provider';
import { buildOverviewView, useOverview } from '@/features/overview';
import { updateWorkItem, useUpdateWorkItem } from '@/features/work-items';
import { queryKeys } from '@/lib/query-keys';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

vi.mock('@/features/work-items/actions/work-item-actions', () => ({
  createWorkItem: vi.fn(),
  updateWorkItem: vi.fn(),
  setAllocation: vi.fn(),
  removeAllocation: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const overview = buildOverviewView(teamDataFromInput(nov2026, TEAM));
const requests: URL[] = [];

const server = setupServer(
  http.get('*/api/v1/overview', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json(overview);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  requests.length = 0;
  vi.clearAllMocks();
});
afterAll(() => server.close());

function setup(teamId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      {teamId ? <TeamProvider teamId={teamId}>{children}</TeamProvider> : children}
    </QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useOverview', () => {
  it('fetches /api/v1/overview and parses it', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.kpis.teamSize).toBe(6);
    expect(requests[0]?.searchParams.has('team')).toBe(false);
  });

  it('sends the team when a TeamProvider sets one', async () => {
    const { wrapper } = setup('7d3c9c1e-0000-4000-8000-000000000001');
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(requests[0]?.searchParams.get('team')).toBe('7d3c9c1e-0000-4000-8000-000000000001');
  });

  it('ends in error with the server’s code', async () => {
    server.use(
      http.get('*/api/v1/overview', () =>
        HttpResponse.json({ error: { code: 'UNEXPECTED', message: 'Boom' } }, { status: 500 }),
      ),
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ code: 'UNEXPECTED', message: 'Boom' });
  });

  it('treats a response that fails the schema as an error', async () => {
    server.use(http.get('*/api/v1/overview', () => HttpResponse.json({ kpis: 'nope' })));
    const { wrapper } = setup();
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ code: 'UNEXPECTED' });
  });

  it('treats an error without a JSON body as UNEXPECTED', async () => {
    server.use(http.get('*/api/v1/overview', () => new HttpResponse('down', { status: 503 })));
    const { wrapper } = setup();
    const { result } = renderHook(() => useOverview(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ code: 'UNEXPECTED' });
  });
});

describe('useUpdateWorkItem', () => {
  it('invalidates overview and reports on success, so the overview refetches', async () => {
    vi.mocked(updateWorkItem).mockResolvedValue({ ok: true, data: { id: 'w1' } });
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => ({ overview: useOverview(), update: useUpdateWorkItem() }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.overview.isSuccess).toBe(true));

    await act(() => result.current.update.mutateAsync({ id: 'w1', start: '2026-11-16', end: '2026-11-17' }));

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toContainEqual(queryKeys.scope('overview', 'current'));
    expect(keys).toContainEqual(queryKeys.scope('reports', 'current'));
    expect(keys).toContainEqual(queryKeys.scope('timeline', 'current'));
    expect(keys).toContainEqual(queryKeys.scope('work-items', 'current'));
    await waitFor(() => expect(requests).toHaveLength(2));
  });

  it('shows the action’s message in a toast on failure and invalidates nothing', async () => {
    vi.mocked(updateWorkItem).mockResolvedValue({
      ok: false,
      code: 'END_BEFORE_START',
      message: 'End date must be on or after start date',
    });
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateWorkItem(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ id: 'w1', end: '2026-11-01' })).rejects.toMatchObject({
        code: 'END_BEFORE_START',
      });
    });
    expect(toast.error).toHaveBeenCalledWith('End date must be on or after start date');
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('turns a thrown action (network down) into UNEXPECTED', async () => {
    vi.mocked(updateWorkItem).mockRejectedValue(new Error('fetch failed'));
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateWorkItem(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ id: 'w1' })).rejects.toMatchObject({ code: 'UNEXPECTED' });
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
