import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';

import { getDb } from '@/db/client';
import { SettingsScreen } from '@/features/settings';
import { getServerQueryClient } from '@/lib/query-client';
import { CURRENT_TEAM, queryKeys } from '@/lib/query-keys';
import { requireTeamOrg } from '@/server/auth';
import { loadSettingsView } from '@/server/settings-loader';

export const metadata: Metadata = { title: 'Settings · Capacity Planner' };

/** Settings: prefetch the team's and the user's settings (never the token), then render the screen. */
export default async function SettingsPage() {
  const { orgId, clerkUserId } = await requireTeamOrg();
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.settings(CURRENT_TEAM),
    queryFn: () => loadSettingsView({ db: getDb(), orgId, clerkUserId }, {}),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SettingsScreen />
    </HydrationBoundary>
  );
}
