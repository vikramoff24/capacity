import { timelineParamsSchema } from '@/features/timeline/schema/timeline-view-schema';
import { buildTimelineView } from '@/features/timeline/utils/build-timeline-view';

import { viewHandler } from './view-handler';

/** `GET /api/v1/timeline[?person=&month=]`; an unknown person is `NOT_FOUND`, as on the real route. */
export const timelineHandler = viewHandler({
  path: 'timeline',
  params: timelineParamsSchema,
  build: (data, { person, month }) => buildTimelineView(data, { personId: person, month }),
});
