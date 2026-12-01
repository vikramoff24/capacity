/**
 * Shared setup for the sync tests: PGlite plus the simulated Azure DevOps (MSW), never the network. The test
 * file still mocks `@/env` (a `TOKEN_ENCRYPTION_KEY`) and, for server actions, `@/server/auth` and
 * `@/db/client` through `../db/app-harness`; then `const f = setupSyncFixture();` at the top level.
 */
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll } from 'vitest';

import type { Database } from '@/db/client';
import { loadEngineInput } from '@/db/load-input';
import { syncRuns, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { snapshotRows } from '@/engine/snapshot';
import { findConnection, upsertConnection } from '@/integrations/azure-devops/connection-store';
import { runAzureDevOpsSync, type SyncOptions } from '@/integrations/azure-devops/sync';
import { encryptToken, tokenLast4 } from '@/integrations/crypto';
import type { Logger } from '@/lib/logger';
import { ADO_MOCK_AREA_PATH, ADO_MOCK_ORGANIZATION_URL, ADO_MOCK_PROJECT } from '@/mocks/azure-devops/state';

import { harness } from '../db/app-harness';
import { type SeededOrg, seedOrg } from '../db/org-fixture';
import { createTestDb, type TestDb } from '../db/test-db';
import { createAdoTestServer } from './ado-test-server';

export const TOKEN = 'lead-pat-5f3a9c1e7b2d4f6a8c0e1b3d5f7a9c1e3b5d7f9a1c3eQ7xZ';
/** 10 Nov 2026, 10:00 in Asia/Kolkata. */
const T0 = Date.parse('2026-11-10T04:30:00Z');
/** `minutes` after T0. */
export const at = (minutes: number) => new Date(T0 + minutes * 60_000);
export const NOVEMBER_TASKS = [
  '25982',
  '28143',
  '65988',
  '80021',
  '82174',
  '83869',
  '87628',
  '93338',
  '97810',
  '98324',
  '101010',
];

/** A logger that keeps every line it is given, as JSON. */
export function spyLogger(): { log: Logger; lines: string[] } {
  const lines: string[] = [];
  const record = (level: string) => (msg: string, fields?: object) =>
    lines.push(JSON.stringify({ level, msg, ...fields }));
  const log: Logger = {
    debug: record('debug'),
    info: record('info'),
    warn: record('warn'),
    error: record('error'),
    child: () => log,
  };
  return { log, lines };
}

let orgCount = 0;

/** Registers the database and MSW lifecycle hooks and returns the helpers bound to them. */
export function setupSyncFixture() {
  const ado = createAdoTestServer();
  const state: { testDb?: TestDb } = {};
  const db = (): Database => {
    if (!state.testDb) throw new Error('The test database is not ready');
    return state.testDb.db;
  };

  beforeAll(async () => {
    ado.server.listen({ onUnhandledRequest: 'error' });
    state.testDb = await createTestDb();
    harness.db = state.testDb.db;
  });
  afterEach(() => ado.reset());
  afterAll(async () => {
    ado.server.close();
    await state.testDb?.close();
  });

  /** A seeded November team with its people but none of its Azure DevOps items, connected to the mock. */
  async function connectedTeam(): Promise<SeededOrg> {
    orgCount += 1;
    const a = await seedOrg(db(), `sync_${orgCount}`);
    const org = scoped(a.orgId, db());
    await org.removeWhere(workItems, eq(workItems.source, 'azure_devops'));
    const encrypted = encryptToken(TOKEN);
    await upsertConnection(org, {
      teamId: a.teamId,
      provider: 'azure_devops',
      organizationUrl: ADO_MOCK_ORGANIZATION_URL,
      project: ADO_MOCK_PROJECT,
      areaPath: ADO_MOCK_AREA_PATH,
      tokenCiphertext: encrypted.ciphertext,
      tokenIv: encrypted.iv,
      tokenTag: encrypted.tag,
      tokenLast4: tokenLast4(TOKEN),
      tokenExpiresOn: '2027-02-01',
    });
    harness.session = { clerkUserId: a.clerkUserId, orgId: a.orgId };
    return a;
  }

  const sync = (a: SeededOrg, minutes: number, more: Partial<SyncOptions> = {}) =>
    runAzureDevOpsSync(
      db(),
      { orgId: a.orgId, teamId: a.teamId },
      { trigger: 'schedule', now: at(minutes), ...more },
    );

  const org = (a: SeededOrg) => scoped(a.orgId, db());

  async function itemByExternalId(a: SeededOrg, externalId: string) {
    const [row] = await org(a).select(workItems, eq(workItems.externalId, externalId));
    if (!row) throw new Error(`No item ${externalId}`);
    return row;
  }

  async function connection(a: SeededOrg) {
    const row = await findConnection(org(a), a.teamId);
    if (!row) throw new Error('No connection');
    return row;
  }

  async function overloadedOn(a: SeededOrg, date: string, name: string): Promise<boolean> {
    const input = await loadEngineInput({ db: db(), orgId: a.orgId, teamId: a.teamId, today: date });
    return snapshotRows(input, date).find((r) => r.personId === a.person(name))?.overloaded ?? false;
  }

  return {
    ado,
    db,
    org,
    connectedTeam,
    sync,
    itemByExternalId,
    connection,
    overloadedOn,
    syncedItems: (a: SeededOrg) => org(a).select(workItems, eq(workItems.source, 'azure_devops')),
    runs: (a: SeededOrg) => org(a).select(syncRuns),
    /** The ids of every `workitemsbatch` request since the last reset. */
    batchIds: () =>
      Promise.all(
        ado.requestsTo('/workitemsbatch').map(async (r) => ((await r.json()) as { ids: number[] }).ids),
      ),
  };
}
