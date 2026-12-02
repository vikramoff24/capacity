/**
 * Domain enumerations and defaults shared by the database schema, the feature schemas and the browser.
 * Kept free of Drizzle so client code can import them without pulling the database layer into a bundle.
 */
export const WORK_ITEM_SOURCES = ['manual', 'azure_devops', 'excel'] as const;
export type WorkItemSource = (typeof WORK_ITEM_SOURCES)[number];

export const STATE_CATEGORIES = ['not_started', 'in_progress', 'done', 'removed'] as const;
export type StateCategory = (typeof STATE_CATEGORIES)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_WORKING_WEEKDAYS = [1, 2, 3, 4, 5];
export const DEFAULT_HOURS_PER_DAY = 8;
export const FULL_CAPACITY_PCT = 100;

/** Default Azure DevOps state → category map (plan, Global Constraints); editable per organisation. */
export const DEFAULT_STATE_MAP: Readonly<Record<string, StateCategory>> = {
  New: 'not_started',
  Active: 'in_progress',
  Resolved: 'done',
  Closed: 'done',
  Removed: 'removed',
};

/** The raw state written for a manual item in each category (the reverse of the default map). */
export const RAW_STATE_FOR: Readonly<Record<StateCategory, string>> = {
  not_started: 'New',
  in_progress: 'Active',
  done: 'Closed',
  removed: 'Removed',
};

/** Azure DevOps connections (Task 12): providers, statuses, effort units and sync bookkeeping. */
export const INTEGRATION_PROVIDERS = ['azure_devops'] as const;
export const CONNECTION_STATUSES = ['connected', 'expiring', 'stopped'] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];
export const EFFORT_UNITS = ['hours', 'days'] as const;
export const SYNC_TRIGGERS = ['schedule', 'manual'] as const;
export const SYNC_OUTCOMES = ['ok', 'partial', 'failed'] as const;
export const DEFAULT_START_FIELD = 'Microsoft.VSTS.Scheduling.StartDate';
export const DEFAULT_END_FIELD = 'Microsoft.VSTS.Scheduling.FinishDate';
