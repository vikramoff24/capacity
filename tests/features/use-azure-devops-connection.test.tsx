// @vitest-environment jsdom
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAzureDevOpsConnection } from '@/features/settings';
import { ActionError } from '@/lib/action-result';

const actions = vi.hoisted(() => ({
  testAzureDevOpsConnection: vi.fn(),
  saveAzureDevOpsConnection: vi.fn(),
  replaceAzureDevOpsToken: vi.fn(),
  disconnectAzureDevOps: vi.fn(),
}));

vi.mock('@/features/settings/actions/azure-devops-actions', () => actions);

const TEAM_ID = '7f1c2c1e-4b8a-4a8e-9a57-2f1d1b0c9e11';

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useAzureDevOpsConnection(), { wrapper });
  return { result, invalidate };
}

describe('useAzureDevOpsConnection', () => {
  it('turns a failed action into the mutation error, with its code and message', async () => {
    actions.testAzureDevOpsConnection.mockResolvedValue({ ok: false, code: 'UNAUTHORIZED', message: 'No.' });
    const { result, invalidate } = setup();
    act(() => result.current.test.mutate({ organizationUrl: 'x', project: 'p', areaPath: 'a', token: 't' }));
    await waitFor(() => expect(result.current.test.isError).toBe(true));
    expect(result.current.test.error).toBeInstanceOf(ActionError);
    expect(result.current.test.error).toMatchObject({ code: 'UNAUTHORIZED', message: 'No.' });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('returns the data and invalidates settings after save, token replacement and disconnect', async () => {
    actions.saveAzureDevOpsConnection.mockResolvedValue({ ok: true, data: { tokenLast4: 'Q7xZ' } });
    actions.replaceAzureDevOpsToken.mockResolvedValue({ ok: true, data: { tokenLast4: 'NeW1' } });
    actions.disconnectAzureDevOps.mockResolvedValue({ ok: true, data: null });
    const { result, invalidate } = setup();
    await act(() =>
      result.current.save.mutateAsync({
        teamId: TEAM_ID,
        organizationUrl: 'https://dev.azure.com/o',
        project: 'p',
        areaPath: 'a',
        token: 't',
        tokenExpiresOn: '2027-01-01',
      }),
    );
    await act(() =>
      result.current.replaceToken.mutateAsync({ teamId: TEAM_ID, token: 't', tokenExpiresOn: '2027-01-01' }),
    );
    await act(() => result.current.disconnect.mutateAsync({ teamId: TEAM_ID }));
    await waitFor(() => expect(result.current.disconnect.isSuccess).toBe(true));
    expect(result.current.save.data).toEqual({ tokenLast4: 'Q7xZ' });
    expect(invalidate).toHaveBeenCalledTimes(3);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['settings', 'current'] });
  });
});
