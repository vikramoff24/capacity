import { parseAsString, parseAsStringLiteral } from 'nuqs/server';

import { WORK_ITEMS_TABS } from './work-items-tabs';

/** The health chips of the Scheduled tab, as they appear in `?health=` (canvas: All, Overdue, At risk, Overloaded, On track). */
export const HEALTH_FILTERS = ['all', 'overdue', 'at-risk', 'overloaded', 'on-track'] as const;
export type HealthFilter = (typeof HEALTH_FILTERS)[number];

/**
 * The Work items URL state: `?tab=scheduled&health=overdue&from=2026-11-10&to=2026-11-20&item=98324`
 * (`item` = Azure DevOps id, or the app id).
 */
export const workItemsSearchParams = {
  tab: parseAsStringLiteral(WORK_ITEMS_TABS).withDefault('scheduled'),
  health: parseAsStringLiteral(HEALTH_FILTERS).withDefault('all'),
  from: parseAsString,
  to: parseAsString,
  item: parseAsString,
};
