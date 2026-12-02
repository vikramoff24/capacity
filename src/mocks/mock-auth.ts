import { SEED } from '@/db/seed';

import { ensureMockDb } from './mock-db';

/**
 * Mock mode's sign-in (plan, Task 11): everyone is the seeded lead Vikram in the seeded organisation, and Clerk
 * is never called. Awaiting it also makes sure the in-memory database is ready for `getDb()`.
 */
export async function mockOrgContext(): Promise<{ clerkUserId: string; orgId: string }> {
  const { orgId } = await ensureMockDb();
  return { clerkUserId: SEED.clerkUserId, orgId };
}
