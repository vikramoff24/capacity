import { fetchView } from '@/lib/api-client';

import type { ReportsView } from '../types/reports-view';

/** `GET /api/v1/reports?from=&to=`, parsed with `reportsViewSchema` (loaded on the first client fetch). */
export async function fetchReports(
  teamId: string,
  range: { from: string; to: string },
): Promise<ReportsView> {
  const { reportsViewSchema } = await import('../schema/reports-view-schema');
  return fetchView('reports', { params: { team: teamId, ...range }, schema: reportsViewSchema });
}
