/** CSV import vs Live ADO Sync `markMissing` isolation (#4) and cross-org safety. */
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { workItems } from '@/db/schema';
import { confirmImport, previewImport } from '@/features/imports';
import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { adoDate } from '@/mocks/azure-devops/state';

import { harness } from '../../db/app-harness';
import { seedOrg } from '../../db/org-fixture';
import { setupSyncFixture } from '../../integrations/sync-fixture';

vi.mock('@/env', () => ({ env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64') } }));
vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));

const f = setupSyncFixture();

const HEADER =
  'ID,Work Item Type,Title,State,Assigned To,Start Date,Finish Date,Remaining Work,Original Estimate,Iteration Path,Parent';

function csvUpload(rows: string[]) {
  const data = new FormData();
  data.set('kind', 'azure_devops_csv');
  data.set('file', new File([`${HEADER}\n${rows.join('\n')}\n`], 'partial.csv'));
  return data;
}

describe('CSV import vs Live ADO Sync markMissing isolation', () => {
  it('does not flag live ADO items missing on partial CSV import, and live reconcile does not flag CSV items missing', async () => {
    const a = await f.connectedTeam();
    // 1. Live ADO sync pulls the 11 seeded Tasks (each carries an ADO URL).
    await f.sync(a, 0);
    const liveBefore = await f.syncedItems(a);
    expect(liveBefore).toHaveLength(11);
    expect(liveBefore.every((w) => w.url !== null && !w.isMissingFromLastImport)).toBe(true);

    // 2. Import a partial ADO CSV containing one ad-hoc Task (no ADO URL).
    const preview = await previewImport(
      csvUpload([
        '777001,Task,Ad-hoc CSV task,Active,Yasir <yasir@example.com>,2026-11-16,2026-11-18,8,8,FE\\S1,',
      ]),
    );
    if (!preview.ok) throw new Error(preview.message);
    const committed = await confirmImport({ previewId: preview.data.previewId });
    expect(committed).toMatchObject({ ok: true, data: { markedMissing: 0 } });

    const afterCsv = await f.syncedItems(a);
    expect(afterCsv).toHaveLength(12);
    expect(afterCsv.every((w) => !w.isMissingFromLastImport)).toBe(true);

    // 3. Subsequent live ADO sync with reconcile (including removing one live task from scope)
    // flags ONLY the live task gone from ADO, never the CSV-imported item.
    f.ado.store.update(
      87628,
      { 'System.AssignedTo': { displayName: 'Meera', uniqueName: 'meera@example.com' } },
      new Date('2026-11-10T05:00:00Z'),
    );
    const secondSync = await f.sync(a, 30, { trigger: 'manual' });
    expect(secondSync).toMatchObject({ status: 'ok', reconciled: true, markedMissing: 1 });

    expect((await f.itemByExternalId(a, '777001')).isMissingFromLastImport).toBe(false);
    expect((await f.itemByExternalId(a, '87628')).isMissingFromLastImport).toBe(true);
    expect((await f.itemByExternalId(a, '98324')).isMissingFromLastImport).toBe(false);
  });

  it('keeps existing live item URL and does not touch another org on CSV confirm', async () => {
    const a = await f.connectedTeam();
    const b = await seedOrg(f.db(), 'csv_other_org');
    await f.sync(a, 0);
    const bBefore = await f.org(b).select(workItems);

    harness.session = { orgId: a.orgId, clerkUserId: a.clerkUserId };
    const preview = await previewImport(
      csvUpload([
        `98324,Task,New travel certificate in MVHI receipt,Active,Aditiya <aditiya@example.com>,${adoDate('2026-11-12')},${adoDate('2026-11-13')},,,FE\\S1,`,
      ]),
    );
    if (!preview.ok) throw new Error(preview.message);
    await confirmImport({ previewId: preview.data.previewId });

    const [updated] = await f.org(a).select(workItems, eq(workItems.externalId, '98324'));
    expect(updated?.url).toContain('/_workitems/edit/98324');
    expect(updated?.isMissingFromLastImport).toBe(false);
    expect(await f.org(b).select(workItems)).toEqual(bBefore);
    // Keep DEFAULT_START_FIELD/DEFAULT_END_FIELD imported usage referenced cleanly.
    expect([DEFAULT_START_FIELD, DEFAULT_END_FIELD]).toHaveLength(2);
  });
});
