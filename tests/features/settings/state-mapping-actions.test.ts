/** `addStateMapping` server action tests: Zod validation, idempotency, and cross-org isolation (#2). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { stateMappings } from '@/db/schema';
import { scoped } from '@/db/scoped';

import { addStateMapping } from '../../../src/features/settings/actions/settings-actions';
import { harness } from '../../db/app-harness';
import { type SeededOrg, seedOrg } from '../../db/org-fixture';
import { createTestDb, type TestDb } from '../../db/test-db';

vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));

let testDb: TestDb;
let orgA: SeededOrg;
let orgB: SeededOrg;

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  orgA = await seedOrg(testDb.db, 'states_a');
  orgB = await seedOrg(testDb.db, 'states_b');
});

afterAll(async () => {
  await testDb.close();
});

describe('addStateMapping', () => {
  it('validates input with Zod and inserts a trimmed state mapping for the signed-in org', async () => {
    harness.session = { orgId: orgA.orgId, clerkUserId: orgA.clerkUserId };

    expect(await addStateMapping({ rawState: '   ', category: 'in_progress' })).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
    });

    const created = await addStateMapping({ rawState: '  Code Review  ', category: 'in_progress' });
    expect(created).toMatchObject({ ok: true, data: { id: expect.any(String) } });

    const rowsA = await scoped(orgA.orgId, testDb.db).select(stateMappings);
    expect(rowsA.find((r) => r.rawState === 'Code Review')).toMatchObject({ category: 'in_progress' });
  });

  it('matches case-insensitively without creating duplicate rows on repeat', async () => {
    harness.session = { orgId: orgA.orgId, clerkUserId: orgA.clerkUserId };
    await addStateMapping({ rawState: 'code review', category: 'done' });

    const rowsA = await scoped(orgA.orgId, testDb.db).select(stateMappings);
    const matching = rowsA.filter((r) => r.rawState.toLowerCase() === 'code review');
    expect(matching).toHaveLength(1);
    expect(matching[0]?.category).toBe('done');
  });

  it('enforces cross-organisation isolation so org B never reads or modifies org A state mappings', async () => {
    const beforeA = await scoped(orgA.orgId, testDb.db).select(stateMappings);
    harness.session = { orgId: orgB.orgId, clerkUserId: orgB.clerkUserId };

    const resB = await addStateMapping({ rawState: 'UAT', category: 'in_progress' });
    expect(resB).toMatchObject({ ok: true });

    const afterA = await scoped(orgA.orgId, testDb.db).select(stateMappings);
    expect(afterA).toEqual(beforeA);
    const rowsB = await scoped(orgB.orgId, testDb.db).select(stateMappings);
    expect(rowsB.map((r) => r.rawState)).toContain('UAT');
  });
});
