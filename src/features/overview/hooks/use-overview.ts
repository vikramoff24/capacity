'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchOverview } from '../api/fetch-overview';

/** The Overview view for the current team. */
export function useOverview() {
  const teamId = useTeamId();
  return useQuery({ queryKey: queryKeys.overview(teamId), queryFn: () => fetchOverview(teamId) });
}
