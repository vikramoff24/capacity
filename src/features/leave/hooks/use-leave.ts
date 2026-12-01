'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchLeave } from '../api/fetch-leave';

/** The Leave view for `month` (`YYYY-MM`; `null` = this month). */
export function useLeave(month: string | null) {
  const teamId = useTeamId();
  return useQuery({ queryKey: queryKeys.leave(teamId, month), queryFn: () => fetchLeave(teamId, month) });
}
