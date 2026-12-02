import { workItemsParamsSchema } from '@/features/work-items/schema/work-items-view-schema';
import { buildWorkItemsView } from '@/features/work-items/utils/build-work-items-view';

import { viewHandler } from './view-handler';

/** `GET /api/v1/work-items[?tab=scheduled|backlog]`. */
export const workItemsHandler = viewHandler({
  path: 'work-items',
  params: workItemsParamsSchema,
  build: (data, { tab }) => buildWorkItemsView(data, tab),
});
