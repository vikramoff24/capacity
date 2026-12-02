import { fetchView } from '@/lib/api-client';

import type { LeaveView } from '../types/leave-view';

/** `GET /api/v1/leave?month=`, parsed with `leaveViewSchema` (loaded on the first client fetch, with zod). */
export async function fetchLeave(teamId: string, month: string | null): Promise<LeaveView> {
  const { leaveViewSchema } = await import('../schema/leave-view-schema');
  return fetchView('leave', { params: { team: teamId, month }, schema: leaveViewSchema });
}
