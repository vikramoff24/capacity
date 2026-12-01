'use client';

import { CreateOrganization } from '@clerk/nextjs';

import { useClerkAppearance } from '@/hooks/use-clerk-appearance';

const AFTER_CREATE_URL = '/';

/** Clerk's create-organisation form, themed to match the app; continues to the overview when done. */
export function ThemedCreateOrganization() {
  return (
    <CreateOrganization appearance={useClerkAppearance()} afterCreateOrganizationUrl={AFTER_CREATE_URL} />
  );
}
