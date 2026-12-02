import { buildPeopleView, type PeopleView } from '@/features/people';
import { buildTimelineView, type TimelineParams, type TimelineView } from '@/features/timeline';
import { buildWorkItemsView, type WorkItemsParams, type WorkItemsView } from '@/features/work-items';

import { teamData, type TeamParam, type ViewContext } from './team-loader';

/**
 * One loader per screen: resolve the team, read its data with a fixed number of queries, run the pure view
 * builder. Route handlers call these after `requireOrg()`. Pages prefetch with a per-view module instead
 * (`overview-loader.ts`, `leave-loader.ts` …), so their server graph does not reach every feature's client hooks.
 */
export type { ViewContext } from './team-loader';
export { loadLeaveView } from './leave-loader';
export { loadOverviewView } from './overview-loader';
export { loadReportsView } from './reports-loader';
export { loadSettingsView } from './settings-loader';

export const loadTimelineView = async (ctx: ViewContext, params: TimelineParams): Promise<TimelineView> =>
  buildTimelineView(await teamData(ctx, params), { personId: params.person, month: params.month });

export const loadPeopleView = async (ctx: ViewContext, params: TeamParam): Promise<PeopleView> =>
  buildPeopleView(await teamData(ctx, params));

export const loadWorkItemsView = async (ctx: ViewContext, params: WorkItemsParams): Promise<WorkItemsView> =>
  buildWorkItemsView(await teamData(ctx, params), params.tab);
