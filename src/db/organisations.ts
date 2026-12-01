/**
 * Stub until Task 2 (database schema): `ensureOrganisation` will upsert the `organisations` row for a
 * Clerk organisation and return our `organisations.id`.
 */
export async function ensureOrganisation(clerkOrgId: string, name: string): Promise<string> {
  throw new Error(`ensureOrganisation is not implemented until Task 2 (org ${clerkOrgId}, "${name}")`);
}
