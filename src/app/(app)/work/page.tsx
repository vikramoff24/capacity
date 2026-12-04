import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createLoader, type SearchParams } from 'nuqs/server';

import { getDb } from '@/db/client';
import { LazyWorkItemsScreen, workItemsSearchParams } from '@/features/work-items';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { requireTeamOrg } from '@/server/auth';
import { loadWorkItemsView } from '@/server/work-items-loader';

export const metadata: Metadata = { title: 'Work items · Capacity Planner' };

const loadSearchParams = createLoader(workItemsSearchParams);

/** Work items: prefetch the tab in the URL on the server, then render the client screen. */
export default async function WorkItemsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const { tab } = await loadSearchParams(searchParams);
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.workItems(CURRENT_TEAM, tab),
    queryFn: () => loadWorkItemsView({ db: getDb(), orgId, clerkUserId }, { tab }),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LazyWorkItemsScreen />
    </HydrationBoundary>
  );
}
