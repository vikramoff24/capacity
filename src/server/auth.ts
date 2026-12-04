import { cache } from 'react';

import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

import { getDb } from '@/db/client';
import { findFirstTeam } from '@/db/load-input';
import { ensureOrganisation, findOrganisationId } from '@/db/organisations';
import { isMockMode } from '@/mocks/mode';

export const SIGN_IN_PATH = '/sign-in';
export const ONBOARDING_PATH = '/onboarding';
export const TEAM_SETUP_PATH = '/onboarding/team';
const DEFAULT_ORG_NAME = 'My team';

export interface OrgContext {
  clerkUserId: string;
  /** Our `organisations.id`, not the Clerk organisation id. */
  orgId: string;
}

/** Returns the organisation's display name, or "My team" when there is none. */
export function toOrgName(clerkOrg: { name: string } | null): string {
  const name = clerkOrg?.name.trim();
  return name ? name : DEFAULT_ORG_NAME;
}

async function loadClerkOrgName(clerkOrgId: string): Promise<string> {
  const client = await clerkClient();
  const organisation = await client.organizations.getOrganization({ organizationId: clerkOrgId });
  return toOrgName(organisation);
}

/**
 * Resolves the signed-in user's active organisation to our organisation id.
 * Redirects to /sign-in when signed out and to /onboarding when no organisation is active. The first visit of a
 * new Clerk organisation creates its row (named from Clerk). In mock mode it resolves to the seeded lead and
 * organisation without calling Clerk (and makes sure the in-memory database is ready).
 */
export const requireOrg = cache(async (): Promise<OrgContext> => {
  if (isMockMode()) {
    const { mockOrgContext } = await import('@/mocks/mock-auth');
    return mockOrgContext();
  }
  const { userId, orgId: clerkOrgId } = await auth();
  if (!userId) redirect(SIGN_IN_PATH);
  if (!clerkOrgId) redirect(ONBOARDING_PATH);

  const db = getDb();
  // Ask Clerk for the name only when the organisation is new to us.
  const existingOrgId = await findOrganisationId(db, clerkOrgId);
  const orgId =
    existingOrgId ?? (await ensureOrganisation(db, clerkOrgId, await loadClerkOrgName(clerkOrgId)));
  return { clerkUserId: userId, orgId };
});

/**
 * Like `requireOrg()`, and also verifies that the organisation has a team, redirecting to
 * `/onboarding/team` when a newly created Clerk organisation has not completed first-team setup.
 */
export const requireTeamOrg = cache(async (): Promise<OrgContext> => {
  const ctx = await requireOrg();
  if (!(await findFirstTeam(getDb(), ctx.orgId))) redirect(TEAM_SETUP_PATH);
  return ctx;
});
