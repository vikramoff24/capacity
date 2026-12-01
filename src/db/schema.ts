/**
 * The database schema. Column names are camelCase here and snake_case in Postgres (`casing: 'snake_case'`).
 * Every table except `organisations` carries `organisation_id`; read and write them through `scoped(orgId)`.
 * The tables live in `schema-base.ts` (organisations, column helpers), `schema-core.ts` (planning) and
 * `schema-integrations.ts` (Azure DevOps); the enumerations live in `@/lib/domain` (browser-safe).
 * Everything is re-exported here, and drizzle-kit reads this file.
 */
export {
  DEFAULT_HOURS_PER_DAY,
  DEFAULT_TIMEZONE,
  DEFAULT_WORKING_WEEKDAYS,
  FULL_CAPACITY_PCT,
  LEAVE_STATUSES,
  type LeaveStatus,
  STATE_CATEGORIES,
  type StateCategory,
  WORK_ITEM_SOURCES,
  type WorkItemSource,
} from '@/lib/domain';

export { organisations } from './schema-base';
export * from './schema-core';
export * from './schema-integrations';
