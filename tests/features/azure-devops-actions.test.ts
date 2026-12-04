import { sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '@/db/client';
import { ensureOrganisation } from '@/db/organisations';
import { integrationConnections, people, syncRuns, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import {
  disconnectAzureDevOps,
  replaceAzureDevOpsToken,
  saveAzureDevOpsConnection,
  testAzureDevOpsConnection,
} from '@/features/settings';
import { loadAzureDevOpsConnection } from '@/integrations/azure-devops/connection-store';
import { ADO_MOCK_ORGANIZATION_URL, ADO_MOCK_PROJECT } from '@/mocks/azure-devops/state';

import { createTestDb, type TestDb } from '../db/test-db';
import { createAdoTestServer } from '../integrations/ado-test-server';

const current = vi.hoisted(() => ({ orgId: '', db: undefined as unknown }));

vi.mock('@/env', () => ({
  env: { TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('base64'), APP_TODAY: '2026-11-10' },
}));
vi.mock('@/server/auth', () => ({
  requireOrg: async () => ({ clerkUserId: 'user_lead', orgId: current.orgId }),
}));
vi.mock('@/db/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/db/client')>()),
  getDb: () => current.db,
}));

const ado = createAdoTestServer();
const TOKEN = 'lead-pat-5f3a9c1e7b2d4f6a8c0e1b3d5f7a9c1e3b5d7f9a1c3eQ7xZ';
const NEW_TOKEN = 'lead-pat-new-000000000000000000000000000000000000000NeW1';

let testDb: TestDb;
let db: Database;
let orgA: string;
let orgB: string;
let teamA: string;
let teamB: string;

const connection = { organizationUrl: ADO_MOCK_ORGANIZATION_URL, project: ADO_MOCK_PROJECT };
const saveInput = (teamId: string) => ({ ...connection, teamId, token: TOKEN, tokenExpiresOn: '2027-02-01' });

const as = (orgId: string) => {
  current.orgId = orgId;
};

/** Every row of every table, as text: what a leaked backup would contain. */
async function databaseDump(): Promise<string> {
  const rowsOf = (result: unknown) => (result as { rows: Record<string, unknown>[] }).rows;
  const tables = rowsOf(
    await db.execute(sql`select table_name from information_schema.tables where table_schema = 'public'`),
  );
  expect(tables.map((t) => t.table_name)).toContain('integration_connections');
  const rows = await Promise.all(
    tables.map(async (t) => rowsOf(await db.execute(sql.raw(`select * from "${String(t.table_name)}"`)))),
  );
  return JSON.stringify(rows);
}

beforeAll(async () => {
  testDb = await createTestDb();
  db = testDb.db;
  current.db = db;
  orgA = await ensureOrganisation(db, 'org_a', 'Alpha');
  orgB = await ensureOrganisation(db, 'org_b', 'Beta');
  teamA = (await scoped(orgA, db).insert(teams, [{ name: 'Frontend' }]))[0]!.id;
  await scoped(orgA, db).insert(
    people,
    ['Vaibhav', 'Shrey', 'Vishok', 'Aditiya', 'Yasir', 'Sanskar'].map((name) => ({
      teamId: teamA,
      name,
      adoIdentity: `${name.toLowerCase()}@example.com`,
    })),
  );
  teamB = (await scoped(orgB, db).insert(teams, [{ name: 'Backend' }]))[0]!.id;
});

beforeEach(async () => {
  await db.delete(integrationConnections);
  as(orgA);
});

afterEach(() => ado.reset());

afterAll(async () => {
  await testDb.close();
});

describe('testAzureDevOpsConnection', () => {
  it('returns who the token belongs to and how many dated Tasks match team emails, and saves nothing', async () => {
    const result = await testAzureDevOpsConnection({ ...connection, token: TOKEN });
    expect(result).toEqual({ ok: true, data: { displayName: 'Vikram', taskCount: 11 } });
    await expect(db.select().from(integrationConnections)).resolves.toHaveLength(0);
  });

  it('returns 0 tasks when the team has no DevOps emails yet, and fails on unknown project', async () => {
    as(orgB);
    await expect(testAzureDevOpsConnection({ ...connection, token: TOKEN })).resolves.toEqual({
      ok: true,
      data: { displayName: 'Vikram', taskCount: 0 },
    });
    await expect(
      testAzureDevOpsConnection({ ...connection, project: 'No Such Project', token: TOKEN }),
    ).resolves.toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });

  it('turns an Azure DevOps error into a code and a message, never a throw', async () => {
    ado.setScenario('ado-unauthorized');
    const result = await testAzureDevOpsConnection({ ...connection, token: TOKEN });
    expect(result).toMatchObject({ ok: false, code: 'UNAUTHORIZED' });
    expect(JSON.stringify(result)).not.toContain(TOKEN);
  });

  it('rejects invalid input', async () => {
    const result = await testAzureDevOpsConnection({
      ...connection,
      organizationUrl: 'not a url',
      token: '',
    });
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(ado.requests).toHaveLength(0);
  });

  it('refuses a plain http organisation URL, so the token never travels unencrypted', async () => {
    const result = await testAzureDevOpsConnection({
      ...connection,
      organizationUrl: 'http://dev.azure.com/mock-org',
      token: TOKEN,
    });
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  });

  it('refuses a host that is not Azure DevOps, so the token is never sent elsewhere', async () => {
    const result = await testAzureDevOpsConnection({
      ...connection,
      organizationUrl: 'https://attacker.example/mock-org',
      token: TOKEN,
    });
    expect(result).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(ado.requests).toHaveLength(0);
  });
});

describe('saveAzureDevOpsConnection', () => {
  it('is rejected when the connection test fails, and stores nothing', async () => {
    ado.setScenario('ado-unauthorized');
    const result = await saveAzureDevOpsConnection(saveInput(teamA));
    expect(result).toMatchObject({ ok: false, code: 'UNAUTHORIZED' });
    await expect(db.select().from(integrationConnections)).resolves.toHaveLength(0);
  });

  it('stores the token encrypted with its last 4 characters, and no plain token anywhere in the database', async () => {
    const result = await saveAzureDevOpsConnection(saveInput(teamA));
    expect(result).toMatchObject({
      ok: true,
      data: { tokenLast4: 'Q7xZ', tokenExpiresOn: '2027-02-01', status: 'connected' },
    });
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    const [row] = await db.select().from(integrationConnections);
    expect(row).toMatchObject({
      organisationId: orgA,
      teamId: teamA,
      tokenLast4: 'Q7xZ',
      status: 'connected',
    });
    expect(row?.tokenCiphertext).not.toContain(TOKEN);
    expect(await databaseDump()).not.toContain(TOKEN);
  });

  it('runs the test in the same request: the token reaches Azure DevOps before anything is saved', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    expect(ado.requestsTo('/_apis/connectionData')).toHaveLength(1);
    expect(ado.requestsTo(`/_apis/projects/${encodeURIComponent(ADO_MOCK_PROJECT)}`)).toHaveLength(1);
    expect(ado.requestsTo('/_apis/wit/wiql')).toHaveLength(1);
  });

  it('updates the existing connection of the team instead of adding a second one', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    await saveAzureDevOpsConnection({
      ...saveInput(teamA),
      endField: 'Microsoft.VSTS.Scheduling.FinishDate',
    });
    const rows = await db.select().from(integrationConnections);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.endField).toBe('Microsoft.VSTS.Scheduling.FinishDate');
  });

  it('rejects an expiry date in the past', async () => {
    const result = await saveAzureDevOpsConnection({ ...saveInput(teamA), tokenExpiresOn: '2026-11-09' });
    expect(result).toMatchObject({ ok: false, code: 'TOKEN_EXPIRED' });
  });

  it("refuses another organisation's team", async () => {
    as(orgB);
    const result = await saveAzureDevOpsConnection(saveInput(teamA));
    expect(result).toMatchObject({ ok: false, code: 'TEAM_NOT_FOUND' });
    await expect(db.select().from(integrationConnections)).resolves.toHaveLength(0);
  });

  it('never logs the token', async () => {
    const spies = (['log', 'warn', 'error'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    ado.setScenario('ado-unauthorized');
    await saveAzureDevOpsConnection(saveInput(teamA));
    ado.setScenario('ado-ok');
    await saveAzureDevOpsConnection(saveInput(teamA));
    const logged = JSON.stringify(spies.map((s) => s.mock.calls));
    spies.forEach((s) => s.mockRestore());
    expect(logged).not.toContain(TOKEN);
  });
});

describe('replaceAzureDevOpsToken', () => {
  it('tests and stores the new token, and clears a stopped state', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    const [row] = await db.select().from(integrationConnections);
    await scoped(orgA, db).update(integrationConnections, row!.id, {
      status: 'stopped',
      lastErrorCode: 'UNAUTHORIZED',
    });
    const result = await replaceAzureDevOpsToken({
      teamId: teamA,
      token: NEW_TOKEN,
      tokenExpiresOn: '2027-03-01',
    });
    expect(result).toMatchObject({ ok: true, data: { tokenLast4: 'NeW1', status: 'connected' } });
    const [updated] = await db.select().from(integrationConnections);
    expect(updated).toMatchObject({ tokenLast4: 'NeW1', tokenExpiresOn: '2027-03-01', lastErrorCode: null });
    expect(await databaseDump()).not.toContain(NEW_TOKEN);
  });

  it('keeps the old token when the new one fails the test', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    ado.setScenario('ado-unauthorized');
    const result = await replaceAzureDevOpsToken({
      teamId: teamA,
      token: NEW_TOKEN,
      tokenExpiresOn: '2027-03-01',
    });
    expect(result).toMatchObject({ ok: false, code: 'UNAUTHORIZED' });
    const [row] = await db.select().from(integrationConnections);
    expect(row?.tokenLast4).toBe('Q7xZ');
  });

  it("can't replace another organisation's token", async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    as(orgB);
    const result = await replaceAzureDevOpsToken({
      teamId: teamA,
      token: NEW_TOKEN,
      tokenExpiresOn: '2027-03-01',
    });
    expect(result).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    const [row] = await db.select().from(integrationConnections);
    expect(row?.tokenLast4).toBe('Q7xZ');
  });
});

describe('disconnectAzureDevOps', () => {
  it('deletes the connection and its sync runs', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    const [row] = await db.select().from(integrationConnections);
    await scoped(orgA, db).insert(syncRuns, [
      { connectionId: row!.id, startedAt: new Date(), trigger: 'manual', outcome: 'ok' },
    ]);
    await expect(disconnectAzureDevOps({ teamId: teamA })).resolves.toEqual({ ok: true, data: null });
    await expect(db.select().from(integrationConnections)).resolves.toHaveLength(0);
    await expect(db.select().from(syncRuns)).resolves.toHaveLength(0);
  });

  it("can't disconnect another organisation", async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    as(orgB);
    await expect(disconnectAzureDevOps({ teamId: teamA })).resolves.toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    await expect(db.select().from(integrationConnections)).resolves.toHaveLength(1);
  });
});

describe('loadAzureDevOpsConnection', () => {
  it('returns the safe view: no token, no ciphertext', async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    const view = await loadAzureDevOpsConnection(scoped(orgA, db), { teamId: teamA, today: '2027-01-25' });
    expect(view).toMatchObject({ tokenLast4: 'Q7xZ', status: 'expiring', project: ADO_MOCK_PROJECT });
    expect(Object.keys(view ?? {}).join()).not.toMatch(/ciphertext|iv|tag/i);
  });

  it("another organisation can't read the connection", async () => {
    await saveAzureDevOpsConnection(saveInput(teamA));
    await expect(
      loadAzureDevOpsConnection(scoped(orgB, db), { teamId: teamA, today: '2026-11-10' }),
    ).resolves.toBeNull();
    await expect(
      loadAzureDevOpsConnection(scoped(orgB, db), { teamId: teamB, today: '2026-11-10' }),
    ).resolves.toBeNull();
  });
});
