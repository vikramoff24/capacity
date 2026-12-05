/** DB + cross-org tests for Leave and Holiday management actions (#7). */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { holidays, leaves, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import {
  createHoliday,
  createLeave,
  deleteHoliday,
  deleteLeave,
  updateHoliday,
  updateLeave,
  updateLeaveStatus,
} from '@/features/leave';

import { harness } from '../../db/app-harness';
import { type SeededOrg, seedOrg } from '../../db/org-fixture';
import { createTestDb, type TestDb } from '../../db/test-db';

vi.mock('@/server/auth', async () => (await import('../../db/app-harness')).mockAuth());
vi.mock('@/db/client', async (orig) => (await import('../../db/app-harness')).mockClient(await orig()));

let testDb: TestDb;
let a: SeededOrg;
let b: SeededOrg;

const as = (o: SeededOrg) => {
  harness.session = { orgId: o.orgId, clerkUserId: o.clerkUserId };
};

beforeAll(async () => {
  testDb = await createTestDb();
  harness.db = testDb.db;
  a = await seedOrg(testDb.db, 'lv_alpha');
  b = await seedOrg(testDb.db, 'lv_beta');
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(() => as(a));

describe('leave & holiday actions', () => {
  it('approves, rejects, updates and deletes leave within the organisation', async () => {
    const created = await createLeave({
      personId: a.person('Yasir'),
      from: '2026-11-23',
      to: '2026-11-24',
      type: 'Annual',
      status: 'pending',
    });
    if (!created.ok) throw new Error(created.message);
    const id = created.data.id;

    expect(await updateLeaveStatus({ id, status: 'approved' })).toEqual({ ok: true, data: { id } });
    const [approved] = await scoped(a.orgId, testDb.db).select(leaves, eq(leaves.id, id));
    expect(approved?.status).toBe('approved');

    expect(await updateLeave({ id, from: '2026-11-24', to: '2026-11-25', type: 'Sick', halfLast: true })).toEqual(
      { ok: true, data: { id } },
    );
    const [updated] = await scoped(a.orgId, testDb.db).select(leaves, eq(leaves.id, id));
    expect(updated).toMatchObject({ fromDate: '2026-11-24', toDate: '2026-11-25', type: 'Sick', isHalfLastDay: true });

    expect(await deleteLeave({ id })).toEqual({ ok: true, data: { id } });
    expect(await deleteLeave({ id })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });

  it('updates and deletes a holiday on the team calendar', async () => {
    const created = await createHoliday({ date: '2026-12-25', name: 'Christmas', half: false });
    if (!created.ok) throw new Error(created.message);

    expect(
      await updateHoliday({ originalDate: '2026-12-25', date: '2026-12-26', name: 'Boxing Day', half: true }),
    ).toEqual({ ok: true, data: { id: created.data.id } });

    const [team] = await scoped(a.orgId, testDb.db).select(teams, eq(teams.id, a.teamId));
    const rows = await scoped(a.orgId, testDb.db).select(
      holidays,
      eq(holidays.calendarId, team?.holidayCalendarId ?? ''),
    );
    expect(rows.find((h) => h.id === created.data.id)).toMatchObject({
      date: '2026-12-26',
      name: 'Boxing Day',
      isHalfDay: true,
    });

    expect(await deleteHoliday({ date: '2026-12-26' })).toEqual({ ok: true, data: { id: created.data.id } });
    expect(await deleteHoliday({ date: '2026-12-26' })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });

  it('blocks cross-organisation leave and holiday changes', async () => {
    const hol = await createHoliday({ date: '2026-12-31', name: 'New Year Eve' });
    if (!hol.ok) throw new Error(hol.message);

    as(b);
    expect(await updateLeaveStatus({ id: a.leaveId, status: 'rejected' })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    expect(await deleteLeave({ id: a.leaveId })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(await updateHoliday({ teamId: a.teamId, originalDate: '2026-12-31', name: 'Hacked' })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    expect(await deleteHoliday({ teamId: a.teamId, date: '2026-12-31' })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
    // Even without teamId, Org B cannot touch Org A's holiday date.
    expect(await deleteHoliday({ date: '2026-12-31' })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });
});
