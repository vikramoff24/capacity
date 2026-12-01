'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchTimeline } from '../api/fetch-timeline';

/** One person's month on the Timeline; `null` picks the first person / the current month. */
export function useTimeline(personId: string | null, month: string | null) {
  const teamId = useTeamId();
  return useQuery({
    queryKey: queryKeys.timeline(teamId, personId, month),
    queryFn: () => fetchTimeline({ teamId, personId, month }),
  });
}
