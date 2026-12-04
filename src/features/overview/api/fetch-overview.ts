import { fetchView } from '@/lib/api-client';

import type { OverviewView } from '../types/overview-view';

/**
 * `GET /api/v1/overview`, parsed with `overviewViewSchema`. The schema (and zod) load on the first client
 * fetch, not with the page: the page is prefetched on the server, so the first paint never needs them.
 */
export async function fetchOverview(teamId: string, week: string | null = null): Promise<OverviewView> {
  const { overviewViewSchema } = await import('../schema/overview-view-schema');
  return fetchView('overview', { params: { team: teamId, week }, schema: overviewViewSchema });
}
