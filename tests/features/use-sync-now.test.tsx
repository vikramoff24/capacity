// @vitest-environment jsdom
/** `useSyncNow`: calls the action for the page's team and refreshes every view. */
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';

import { TeamProvider } from '@/components/team-provider';
import { syncNow, useSyncNow } from '@/features/settings';
import { ALL_VIEWS, queryKeys } from '@/lib/query-keys';

vi.mock('@/features/settings/actions/sync-now-action', () => ({ syncNow: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const TEAM_ID = '5b0c2f9e-3c44-4a43-9b0a-1f3f1d7f4a11';
const SYNCED = { status: 'ok' as const, created: 0, updated: 2, markedMissing: 0, problems: 0 };

function setup(teamId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      {teamId ? <TeamProvider teamId={teamId}>{children}</TeamProvider> : children}
    </QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useSyncNow', () => {
  it('syncs the current team and invalidates every view', async () => {
    vi.mocked(syncNow).mockResolvedValue({ ok: true, data: SYNCED });
    const { client, wrapper } = setup();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useSyncNow(), { wrapper });

    await expect(act(() => result.current.mutateAsync())).resolves.toEqual(SYNCED);

    expect(syncNow).toHaveBeenCalledWith({});
    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toEqual(ALL_VIEWS.map((view) => queryKeys.scope(view, 'current')));
  });

  it('names the page’s team, and shows a failure in a toast without invalidating', async () => {
    vi.mocked(syncNow).mockResolvedValue({ ok: false, code: 'UNAVAILABLE', message: 'Try again' });
    const { client, wrapper } = setup(TEAM_ID);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useSyncNow(), { wrapper });

    await expect(act(() => result.current.mutateAsync())).rejects.toMatchObject({ code: 'UNAVAILABLE' });

    expect(syncNow).toHaveBeenCalledWith({ teamId: TEAM_ID });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Try again'));
    expect(invalidate).not.toHaveBeenCalled();
  });
});
