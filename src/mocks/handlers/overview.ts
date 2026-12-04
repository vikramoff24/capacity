import { overviewParamsSchema } from '@/features/overview/schema/overview-view-schema';
import { buildOverviewView } from '@/features/overview/utils/build-overview-view';

import { viewHandler } from './view-handler';

/** `GET /api/v1/overview`. */
export const overviewHandler = viewHandler({
  path: 'overview',
  params: overviewParamsSchema,
  build: (data, params) => buildOverviewView(data, params),
});
