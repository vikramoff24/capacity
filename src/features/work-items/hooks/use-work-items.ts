'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys, type WorkItemsTab } from '@/lib/query-keys';

import { fetchWorkItems } from '../api/fetch-work-items';

/** The Work items view (Scheduled or Backlog tab) for the current team. */
export function useWorkItems(tab: WorkItemsTab) {
  const teamId = useTeamId();
  return useQuery({
    queryKey: queryKeys.workItems(teamId, tab),
    queryFn: () => fetchWorkItems(teamId, tab),
    placeholderData: keepPreviousData,
  });
}
