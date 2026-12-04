import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';

import { getDb } from '@/db/client';
import { OverviewScreen } from '@/features/overview';
import { isIsoCalendarDate } from '@/lib/iso-dates';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { requireTeamOrg } from '@/server/auth';
import { loadOverviewView } from '@/server/overview-loader';
import { currentUserFirstName } from '@/server/user-name';

export const metadata: Metadata = { title: 'Overview · Capacity Planner' };

interface OverviewPageProps {
  searchParams: Promise<{ week?: string | string[] }>;
}

/** Overview: prefetch the view on the server, then hand it to the client screen (no client fetch on load). */
export default async function OverviewPage({ searchParams }: OverviewPageProps) {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const rawWeek = (await searchParams).week;
  const week = typeof rawWeek === 'string' && isIsoCalendarDate(rawWeek) ? rawWeek : null;
  const queryClient = getServerQueryClient();
  const [userName] = await Promise.all([
    currentUserFirstName(),
    queryClient.prefetchQuery({
      queryKey: queryKeys.overview(CURRENT_TEAM, week),
      queryFn: () => loadOverviewView({ db: getDb(), orgId, clerkUserId }, week ? { week } : {}),
    }),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <OverviewScreen userName={userName} initialWeek={week} />
    </HydrationBoundary>
  );
}
