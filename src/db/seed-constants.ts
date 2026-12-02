/**
 * Who the seed is for: the demo organisation, its team and lead (mock mode signs in as this user). Kept apart
 * from `seed.ts` so the browser (the mock handlers) can read it without the database code.
 */
export const SEED = {
  clerkOrgId: 'org_seed_vidal_international',
  clerkUserId: 'user_seed_vikram',
  organisationName: 'Vidal International',
  teamName: 'Frontend',
  userName: 'Vikram',
  calendarName: 'India holidays',
  adoWorkItemUrl: 'https://dev.azure.com/vidal-international/Frontend/_workitems/edit/',
} as const;
