import { fetchView } from '@/lib/api-client';

import { timelineViewSchema } from '../schema/timeline-view-schema';
import type { TimelineView } from '../types/timeline-view';

export interface TimelineRequest {
  teamId: string;
  personId: string | null;
  month: string | null;
}

/** `GET /api/v1/timeline?person=&month=`, parsed with `timelineViewSchema`. */
export const fetchTimeline = ({ teamId, personId, month }: TimelineRequest): Promise<TimelineView> =>
  fetchView('timeline', { params: { team: teamId, person: personId, month }, schema: timelineViewSchema });
