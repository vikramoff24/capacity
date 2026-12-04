import { overviewParamsSchema, overviewViewSchema } from '@/features/overview';
import { loadOverviewView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/overview[?team=&week=]`: the Overview view model. */
export const GET = viewRoute({
  params: overviewParamsSchema,
  schema: overviewViewSchema,
  load: loadOverviewView,
});
