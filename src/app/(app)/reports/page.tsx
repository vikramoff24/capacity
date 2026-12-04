import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createLoader } from 'nuqs/server';

import { getDb } from '@/db/client';
import { resolveTeam } from '@/db/load-input';
import { LazyReportsScreen, reportPeriod, reportUrlParsers } from '@/features/reports';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { getToday } from '@/lib/today';
import { requireTeamOrg } from '@/server/auth';
import { loadReportsView } from '@/server/reports-loader';

export const metadata: Metadata = { title: 'Reports · Capacity Planner' };

const loadSearchParams = createLoader(reportUrlParsers);

interface ReportsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Reports: work out the period in the URL for the team's "today", prefetch it, then render the screen. */
export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const db = getDb();
  const team = await resolveTeam(db, orgId);
  const today = getToday(team.timezone);
  const url = await loadSearchParams(searchParams);
  const period = reportPeriod(url.period, { today, from: url.from, to: url.to });
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.reports(CURRENT_TEAM, period.from, period.to),
    queryFn: () => loadReportsView({ db, orgId, clerkUserId }, { from: period.from, to: period.to }),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LazyReportsScreen today={today} />
    </HydrationBoundary>
  );
}
