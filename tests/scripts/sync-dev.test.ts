import { describe, expect, it, vi } from 'vitest';

import { callSyncRoute, SYNC_ROUTE, tick } from '../../scripts/sync-dev';

const SECRET = 'a-cron-secret-of-sixteen-plus';

describe('pnpm sync:dev', () => {
  it('calls the sync route with the cron secret and returns its answer', async () => {
    const fetch = vi.fn(async () => Response.json({ teams: 1, ok: 1 }));
    const result = await callSyncRoute({ appUrl: 'http://localhost:3000/', secret: SECRET, fetch });
    expect(fetch).toHaveBeenCalledWith(`http://localhost:3000${SYNC_ROUTE}`, {
      headers: { authorization: `Bearer ${SECRET}` },
    });
    expect(result).toEqual({ status: 200, body: { teams: 1, ok: 1 } });
  });

  it('keeps going when the answer is not JSON or the server is down', async () => {
    const notJson = vi.fn(async () => new Response('oops', { status: 502 }));
    expect(await callSyncRoute({ appUrl: 'http://x', secret: SECRET, fetch: notJson })).toEqual({
      status: 502,
      body: null,
    });
    const down = vi.fn(() => Promise.reject(new Error('ECONNREFUSED')));
    await expect(tick({ appUrl: 'http://x', secret: SECRET, fetch: down })).resolves.toBeUndefined();
    await expect(tick({ appUrl: 'http://x', secret: SECRET, fetch: notJson })).resolves.toBeUndefined();
  });
});
