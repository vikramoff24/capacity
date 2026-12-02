import { fetchView } from '@/lib/api-client';
import type { WorkItemsTab } from '@/lib/query-keys';

import type { WorkItemsView } from '../types/work-items-view';

/** `GET /api/v1/work-items?tab=`, parsed with `workItemsViewSchema` (loaded on the first client fetch). */
export async function fetchWorkItems(teamId: string, tab: WorkItemsTab): Promise<WorkItemsView> {
  const { workItemsViewSchema } = await import('../schema/work-items-view-schema');
  return fetchView('work-items', { params: { team: teamId, tab }, schema: workItemsViewSchema });
}
