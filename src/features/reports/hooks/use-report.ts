'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchReports } from '../api/fetch-reports';

/** Period figures from `from` to `to` (inclusive `YYYY-MM-DD`) for the current team. */
export function useReport(from: string, to: string) {
  const teamId = useTeamId();
  return useQuery({
    queryKey: queryKeys.reports(teamId, from, to),
    queryFn: () => fetchReports(teamId, { from, to }),
  });
}
