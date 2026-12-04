import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';

import { getDb } from '@/db/client';
import { LazyLeaveScreen } from '@/features/leave';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { isoMonthSchema } from '@/lib/view-schemas';
import { requireTeamOrg } from '@/server/auth';
import { loadLeaveView } from '@/server/leave-loader';

export const metadata: Metadata = { title: 'Leave · Capacity Planner' };

interface LeavePageProps {
  searchParams: Promise<{ month?: string | string[] }>;
}

/** Leave: prefetch the month in the URL (`?month=2026-11`, this month by default), then render the screen. */
export default async function LeavePage({ searchParams }: LeavePageProps) {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const parsed = isoMonthSchema.safeParse((await searchParams).month);
  const month = parsed.success ? parsed.data : null;
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.leave(CURRENT_TEAM, month),
    queryFn: () => loadLeaveView({ db: getDb(), orgId, clerkUserId }, month ? { month } : {}),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <LazyLeaveScreen />
    </HydrationBoundary>
  );
}
