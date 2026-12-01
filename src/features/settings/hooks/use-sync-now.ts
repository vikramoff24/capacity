'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, teamInput } from '@/lib/query-keys';

import { syncNow } from '../actions/sync-now-action';

/** "Sync now": syncs the team's Azure DevOps connection; synced items change every view, so all are refreshed. */
export function useSyncNow() {
  const teamId = useTeamId();
  return useActionMutation({ action: () => syncNow(teamInput(teamId)), invalidates: ALL_VIEWS });
}
