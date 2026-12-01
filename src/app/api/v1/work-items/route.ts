import { workItemsParamsSchema, workItemsViewSchema } from '@/features/work-items';
import { loadWorkItemsView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/work-items[?team=&tab=scheduled|backlog]`: the Work items view model. */
export const GET = viewRoute({
  params: workItemsParamsSchema,
  schema: workItemsViewSchema,
  load: loadWorkItemsView,
});
