'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchPeople } from '../api/fetch-people';

/** The People view for the current team. */
export function usePeople() {
  const teamId = useTeamId();
  return useQuery({ queryKey: queryKeys.people(teamId), queryFn: () => fetchPeople(teamId) });
}
