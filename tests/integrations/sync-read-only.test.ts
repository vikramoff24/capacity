/** Azure DevOps owns a synced item's title, dates, state and assignee: the work-item actions refuse to change them. */
import { and, eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { allocations } from '@/db/schema';
import { removeAllocation, setAllocation, updateWorkItem } from '@/features/work-items';

import { setupSyncFixture } from './sync-fixture';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));
vi.mock('@/server/auth', async () => (await import('../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../db/app-harness')).mockClient(await orig()));

const f = setupSyncFixture();
const MESSAGE = 'This comes from Azure DevOps. Change it there; it updates here within 5 minutes.';
const OWNED = { ok: false, code: 'OWNED_BY_AZURE_DEVOPS', message: MESSAGE };

describe('the read-only rule for synced items', () => {
  it('refuses changes to a synced item’s title, dates, state or assignee', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    const item = await f.itemByExternalId(a, '98324');
    expect(await updateWorkItem({ id: item.id, start: '2026-11-16', end: '2026-11-17' })).toEqual(OWNED);
    expect(await updateWorkItem({ id: item.id, title: 'Renamed' })).toEqual(OWNED);
    expect(await updateWorkItem({ id: item.id, stateCategory: 'done' })).toEqual(OWNED);
    expect(
      await setAllocation({ workItemId: item.id, personId: a.person('Yasir'), pinnedPct: null }),
    ).toEqual(OWNED);
    const [allocation] = await f.org(a).select(allocations, eq(allocations.workItemId, item.id));
    expect(await removeAllocation({ id: allocation!.id })).toEqual(OWNED);
    expect(await f.itemByExternalId(a, '98324')).toMatchObject({
      startDate: '2026-11-12',
      title: item.title,
    });
  });

  it('still lets the lead change the estimate, notes and pinned %, and resend unchanged owned values', async () => {
    const a = await f.connectedTeam();
    await f.sync(a, 0);
    const item = await f.itemByExternalId(a, '98324');
    const result = await updateWorkItem({
      id: item.id,
      title: item.title,
      start: item.startDate,
      end: item.endDate,
      stateCategory: item.stateCategory,
      notes: 'Waiting on QA',
      estimateDays: 2,
    });
    expect(result).toEqual({ ok: true, data: { id: item.id } });
    expect(
      await setAllocation({ workItemId: item.id, personId: a.person('Aditiya'), pinnedPct: 50 }),
    ).toMatchObject({ ok: true });
    const [allocation] = await f
      .org(a)
      .select(
        allocations,
        and(eq(allocations.workItemId, item.id), eq(allocations.personId, a.person('Aditiya'))),
      );
    expect(allocation?.pinnedPct).toBe(50);
  });
});
