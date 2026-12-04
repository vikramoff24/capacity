import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { getDb } from '@/db/client';
import { loadTimelineSearchParams, TimelineScreen } from '@/features/timeline';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { requireTeamOrg } from '@/server/auth';
import { loadTimelineView } from '@/server/timeline-loader';

export const metadata: Metadata = { title: 'Timeline · Capacity Planner' };

/** Timeline: prefetch the person and month in the URL on the server, then render the client screen. */
export default async function TimelinePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const { person, month } = await loadTimelineSearchParams(searchParams);
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.timeline(CURRENT_TEAM, person, month),
    queryFn: () =>
      loadTimelineView(
        { db: getDb(), orgId, clerkUserId },
        { person: person ?? undefined, month: month ?? undefined },
      ),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <TimelineScreen />
    </HydrationBoundary>
  );
}
