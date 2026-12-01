import { fetchView } from '@/lib/api-client';

import { reportsViewSchema } from '../schema/reports-view-schema';
import type { ReportsView } from '../types/reports-view';

/** `GET /api/v1/reports?from=&to=`, parsed with `reportsViewSchema`. */
export const fetchReports = (teamId: string, range: { from: string; to: string }): Promise<ReportsView> =>
  fetchView('reports', { params: { team: teamId, ...range }, schema: reportsViewSchema });
