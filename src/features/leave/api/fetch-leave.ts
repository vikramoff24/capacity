import { fetchView } from '@/lib/api-client';

import { leaveViewSchema } from '../schema/leave-view-schema';
import type { LeaveView } from '../types/leave-view';

/** `GET /api/v1/leave?month=`, parsed with `leaveViewSchema`. */
export const fetchLeave = (teamId: string, month: string | null): Promise<LeaveView> =>
  fetchView('leave', { params: { team: teamId, month }, schema: leaveViewSchema });
