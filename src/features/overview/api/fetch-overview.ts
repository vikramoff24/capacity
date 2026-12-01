import { fetchView } from '@/lib/api-client';

import { overviewViewSchema } from '../schema/overview-view-schema';
import type { OverviewView } from '../types/overview-view';

/** `GET /api/v1/overview`, parsed with `overviewViewSchema`. */
export const fetchOverview = (teamId: string): Promise<OverviewView> =>
  fetchView('overview', { params: { team: teamId }, schema: overviewViewSchema });
