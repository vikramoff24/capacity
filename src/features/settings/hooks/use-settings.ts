'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchSettings } from '../api/fetch-settings';

/** The Settings view for the current team and user. */
export function useSettings() {
  const teamId = useTeamId();
  return useQuery({ queryKey: queryKeys.settings(teamId), queryFn: () => fetchSettings(teamId) });
}
