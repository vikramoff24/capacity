import { eq } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { allocations, leaves, people, workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { seedNovember } from '@/db/seed';

/** A seeded November organisation and the database ids tests need from it. */
export interface SeededOrg {
  orgId: string;
  teamId: string;
  clerkUserId: string;
  /** Fixture name ("Aditiya") → person id. */
  person: (name: string) => string;
  /** External id ("98324") or title → work item id. */
  item: (key: string) => string;
  allocationId: string;
  leaveId: string;
}

const must = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`Seeded org has no ${what}`);
  return value;
};

/** Seeds `nov2026` as its own organisation (`org_<name>`) and looks up the ids. */
export async function seedOrg(db: Database, name: string): Promise<SeededOrg> {
  const clerkUserId = `user_${name}`;
  const { orgId, teamId } = await seedNovember(db, { clerkOrgId: `org_${name}`, clerkUserId });
  const org = scoped(orgId, db);
  const [personRows, itemRows, allocationRows, leaveRows] = await Promise.all([
    org.select(people),
    org.select(workItems),
    org.select(allocations),
    org.select(leaves, eq(leaves.type, 'Annual')),
  ]);
  return {
    orgId,
    teamId,
    clerkUserId,
    person: (n) => must(personRows.find((p) => p.name === n)?.id, n),
    item: (key) => must(itemRows.find((w) => w.externalId === key || w.title === key)?.id, key),
    allocationId: must(allocationRows[0]?.id, 'allocation'),
    leaveId: must(leaveRows[0]?.id, 'leave'),
  };
}
