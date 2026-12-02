import { buildTimelineView, type TimelineParams, type TimelineView } from '@/features/timeline';

import { teamData, type ViewContext } from './team-loader';

/** The Timeline loader on its own (see `overview-loader.ts` for why pages import per-view loaders). */
export const loadTimelineView = async (ctx: ViewContext, params: TimelineParams): Promise<TimelineView> =>
  buildTimelineView(await teamData(ctx, params), { personId: params.person, month: params.month });
