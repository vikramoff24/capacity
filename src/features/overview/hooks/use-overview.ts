'use client';

import { createContext, useContext } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { queryKeys } from '@/lib/query-keys';

import { fetchOverview } from '../api/fetch-overview';

interface OverviewWeekContextValue {
  week: string | null;
  setWeek: (week: string | null) => void;
}

const OverviewWeekContext = createContext<OverviewWeekContextValue>({
  week: null,
  setWeek: () => undefined,
});

/** Provides the selected Overview week (`?week=YYYY-MM-DD`) to every Overview card. */
export const OverviewWeekProvider = OverviewWeekContext.Provider;

/** Reads and updates the Overview week selected by `OverviewScreen`. */
export const useOverviewWeek = (): OverviewWeekContextValue => useContext(OverviewWeekContext);

/** The Overview view for the current team and selected week (`null` = this week). */
export function useOverview(week?: string | null) {
  const teamId = useTeamId();
  const { week: contextWeek } = useOverviewWeek();
  const selected = week === undefined ? contextWeek : week;
  return useQuery({
    queryKey: queryKeys.overview(teamId, selected),
    queryFn: () => fetchOverview(teamId, selected),
    // Switching weeks keeps the current cards visible until the new week arrives.
    placeholderData: keepPreviousData,
  });
}
