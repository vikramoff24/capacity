/** `POST /api/dev/azure-devops/scenario`: mock mode only; sets how the simulated Azure DevOps answers. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/dev/azure-devops/scenario/route';
import { getMockAdo, resetMockAdo } from '@/mocks/mock-ado';

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/dev/azure-devops/scenario', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
  resetMockAdo();
});

describe('POST /api/dev/azure-devops/scenario', () => {
  it('sets the scenario in mock mode, and reset brings back ado-ok', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'mock');
    const res = await post({ scenario: 'ado-unauthorized' });
    expect(res.status).toBe(200);
    expect(getMockAdo().scenario).toBe('ado-unauthorized');
    resetMockAdo();
    expect(getMockAdo().scenario).toBe('ado-ok');
  });

  it('refuses an unknown scenario', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'mock');
    expect((await post({ scenario: 'ado-on-fire' })).status).toBe(400);
    expect((await post({})).status).toBe(400);
  });

  it('does not exist in live mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'live');
    expect((await post({ scenario: 'ado-ok' })).status).toBe(404);
  });
});
