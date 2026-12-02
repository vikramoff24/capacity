'use client';

import { useQueryStates } from 'nuqs';

import { timelineSearchParams } from '../constants/timeline-search-params';

/**
 * The Timeline's person, month and picked day, read from and written to the URL. Picking a person or month
 * pushes a history entry (so Back returns to the previous one) and clears the picked day.
 */
export function useTimelineParams() {
  const [params, setParams] = useQueryStates(timelineSearchParams, { history: 'push' });
  return {
    ...params,
    pickPerson: (person: string) => void setParams({ person, day: null }),
    pickMonth: (month: string) => void setParams({ month, day: null }),
    pickDay: (day: string | null) => void setParams({ day }, { history: 'replace' }),
  };
}
