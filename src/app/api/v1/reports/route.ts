import { reportsParamsSchema, reportsViewSchema } from '@/features/reports';
import { loadReportsView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/reports[?team=&from=&to=]`: period figures (this month by default). */
export const GET = viewRoute({
  params: reportsParamsSchema,
  schema: reportsViewSchema,
  load: loadReportsView,
});
