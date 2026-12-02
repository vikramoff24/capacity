import { buildLeaveView, type LeaveParams, type LeaveView } from '@/features/leave';
import { monthOf } from '@/lib/date-ranges';

import { teamData, type ViewContext } from './team-loader';

/** The Leave loader on its own, for the page to prefetch with (see `overview-loader.ts`). */
export const loadLeaveView = async (ctx: ViewContext, params: LeaveParams): Promise<LeaveView> => {
  const data = await teamData(ctx, params);
  return buildLeaveView(data, params.month ?? monthOf(data.input.today));
};
