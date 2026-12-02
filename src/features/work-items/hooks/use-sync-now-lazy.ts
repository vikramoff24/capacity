'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, teamInput } from '@/lib/query-keys';

/**
 * Settings' "Sync now" for the Work items header. The settings feature is imported on click, not with the page:
 * its public surface carries its schemas and would add ~50 KB to Work items' first-load JS (`pnpm size`).
 * Same behaviour as `useSyncNow`: synced items change every view, so all are refreshed.
 */
export function useSyncNowLazy() {
  const teamId = useTeamId();
  return useActionMutation({
    action: async () => (await import('@/features/settings')).syncNow(teamInput(teamId)),
    invalidates: ALL_VIEWS,
  });
}
