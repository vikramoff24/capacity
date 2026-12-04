import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';

import { getDb } from '@/db/client';
import { PeopleScreen } from '@/features/people';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { requireTeamOrg } from '@/server/auth';
import { loadPeopleView } from '@/server/people-loader';

export const metadata: Metadata = { title: 'People · Capacity Planner' };

/** People: prefetch the team on the server; filtering and search happen in the client screen. */
export default async function PeoplePage() {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.people(CURRENT_TEAM),
    queryFn: () => loadPeopleView({ db: getDb(), orgId, clerkUserId }, {}),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PeopleScreen />
    </HydrationBoundary>
  );
}
