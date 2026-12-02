import { fetchView } from '@/lib/api-client';

import type { TimelineView } from '../types/timeline-view';

export interface TimelineRequest {
  teamId: string;
  personId: string | null;
  month: string | null;
}

/**
 * `GET /api/v1/timeline?person=&month=`, parsed with `timelineViewSchema`. The schema (and zod) load on the
 * first client fetch, not with the page (the page is prefetched on the server).
 */
export async function fetchTimeline({ teamId, personId, month }: TimelineRequest): Promise<TimelineView> {
  const { timelineViewSchema } = await import('../schema/timeline-view-schema');
  return fetchView('timeline', {
    params: { team: teamId, person: personId, month },
    schema: timelineViewSchema,
  });
}
