import { fetchView } from '@/lib/api-client';
import type { WorkItemsTab } from '@/lib/query-keys';

import { workItemsViewSchema } from '../schema/work-items-view-schema';
import type { WorkItemsView } from '../types/work-items-view';

/** `GET /api/v1/work-items?tab=`, parsed with `workItemsViewSchema`. */
export const fetchWorkItems = (teamId: string, tab: WorkItemsTab): Promise<WorkItemsView> =>
  fetchView('work-items', { params: { team: teamId, tab }, schema: workItemsViewSchema });
