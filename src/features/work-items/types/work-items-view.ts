import type { z } from 'zod';

import type { workItemsParamsSchema, workItemsViewSchema } from '../schema/work-items-view-schema';

/** What `GET /api/v1/work-items?tab=` returns (inferred from its zod schema). */
export type WorkItemsView = z.infer<typeof workItemsViewSchema>;
export type WorkItemRow = WorkItemsView['items'][number];
export type WorkItemsParams = z.infer<typeof workItemsParamsSchema>;
