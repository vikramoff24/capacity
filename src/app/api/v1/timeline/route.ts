import { timelineParamsSchema, timelineViewSchema } from '@/features/timeline';
import { loadTimelineView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/timeline[?team=&person=&month=]`: one person's month. */
export const GET = viewRoute({
  params: timelineParamsSchema,
  schema: timelineViewSchema,
  load: loadTimelineView,
});
