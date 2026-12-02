/**
 * One loader per screen: resolve the team, read its data with a fixed number of queries, run the pure view
 * builder. Route handlers call these after `requireOrg()`. Pages prefetch with a per-view module instead
 * (`overview-loader.ts`, `leave-loader.ts` …), so their server graph does not reach every feature's client hooks.
 */
export { loadLeaveView } from './leave-loader';
export { loadOverviewView } from './overview-loader';
export { loadPeopleView } from './people-loader';
export { loadReportsView } from './reports-loader';
export { loadSettingsView } from './settings-loader';
export type { ViewContext } from './team-loader';
export { loadTimelineView } from './timeline-loader';
export { loadWorkItemsView } from './work-items-loader';
