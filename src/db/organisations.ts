import { eq, sql } from 'drizzle-orm';

import type { Database } from './client';
import { organisations } from './schema';

/** Our `organisations.id` for a Clerk organisation, or `undefined` when it has no row yet. */
export async function findOrganisationId(db: Database, clerkOrgId: string): Promise<string | undefined> {
  const [row] = await db
    .select({ id: organisations.id })
    .from(organisations)
    .where(eq(organisations.clerkOrgId, clerkOrgId));
  return row?.id;
}

/**
 * Insert-or-get the organisation for a Clerk organisation and return our `organisations.id`. Safe under
 * concurrent calls: the unique `clerk_org_id` turns a race into a no-op update that still returns the row.
 * An existing organisation keeps its name.
 */
export async function ensureOrganisation(db: Database, clerkOrgId: string, name: string): Promise<string> {
  const [row] = await db
    .insert(organisations)
    .values({ clerkOrgId, name })
    .onConflictDoUpdate({ target: organisations.clerkOrgId, set: { clerkOrgId: sql`excluded.clerk_org_id` } })
    .returning({ id: organisations.id });
  if (!row) throw new Error(`Could not create or find the organisation for ${clerkOrgId}`);
  return row.id;
}

/**
 * Every organisation's id, for jobs that run across organisations (the nightly snapshot). `organisations`
 * is the root table, so this is the one read that is not organisation-scoped; everything after it is.
 */
export async function listOrganisationIds(db: Database): Promise<string[]> {
  const rows = await db.select({ id: organisations.id }).from(organisations);
  return rows.map((r) => r.id);
}
