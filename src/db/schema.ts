import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * The database schema. Column names are camelCase here and snake_case in Postgres (`casing: 'snake_case'`).
 * Every table except `organisations` carries `organisation_id`; read and write them through `scoped(orgId)`.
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

export const workItemSource = pgEnum('work_item_source', WORK_ITEM_SOURCES);
export const stateCategory = pgEnum('state_category', STATE_CATEGORIES);
export const leaveStatus = pgEnum('leave_status', LEAVE_STATUSES);

/** Effort and capacity in day units, half-days allowed (engineering standards § 2). */
const dayUnits = () => numeric({ precision: 6, scale: 2, mode: 'number' });
const emptyTextArray = () =>
  text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`);

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const organisations = pgTable('organisations', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  clerkOrgId: text().notNull().unique('organisations_clerk_org_id_unique'),
  ...timestamps,
});

/** `id`, `organisation_id` (deleting an organisation deletes its rows) and timestamps. */
const orgOwned = () => ({
  id: uuid().primaryKey().defaultRandom(),
  organisationId: uuid()
    .notNull()
    .references(() => organisations.id, { onDelete: 'cascade' }),
  ...timestamps,
});

export const holidayCalendars = pgTable(
  'holiday_calendars',
  { ...orgOwned(), name: text().notNull() },
  (t) => [index().on(t.organisationId)],
);

export const holidays = pgTable(
  'holidays',
  {
    ...orgOwned(),
    calendarId: uuid()
      .notNull()
      .references(() => holidayCalendars.id, { onDelete: 'cascade' }),
    date: date({ mode: 'string' }).notNull(),
    name: text().notNull(),
    isHalfDay: boolean().notNull().default(false),
  },
  (t) => [
    unique('holidays_calendar_id_date_unique').on(t.calendarId, t.date),
    index().on(t.organisationId, t.calendarId, t.date),
  ],
);

export const teams = pgTable(
  'teams',
  {
    ...orgOwned(),
    name: text().notNull(),
    timezone: text().notNull().default(DEFAULT_TIMEZONE),
    workingWeekdays: integer()
      .array()
      .notNull()
      .default(sql`'{1,2,3,4,5}'::integer[]`),
    hoursPerDay: dayUnits().notNull().default(DEFAULT_HOURS_PER_DAY),
    holidayCalendarId: uuid().references(() => holidayCalendars.id, { onDelete: 'set null' }),
    skills: emptyTextArray(),
  },
  (t) => [
    index().on(t.organisationId),
    index().on(t.holidayCalendarId),
    check('teams_hours_per_day_positive', sql`${t.hoursPerDay} > 0`),
    check('teams_working_weekdays_range', sql`${t.workingWeekdays} <@ '{0,1,2,3,4,5,6}'::integer[]`),
  ],
);

export const people = pgTable(
  'people',
  {
    ...orgOwned(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    email: text(),
    role: text(),
    skills: emptyTextArray(),
    capacityPct: integer().notNull().default(FULL_CAPACITY_PCT),
    isActive: boolean().notNull().default(true),
    adoIdentity: text(),
  },
  (t) => [
    index().on(t.organisationId, t.teamId),
    index().on(t.teamId),
    check('people_capacity_pct_range', sql`${t.capacityPct} between 0 and 100`),
  ],
);

export const workItems = pgTable(
  'work_items',
  {
    ...orgOwned(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'restrict' }),
    source: workItemSource().notNull().default('manual'),
    externalId: text(),
    url: text(),
    title: text().notNull(),
    type: text().notNull(),
    rawState: text().notNull(),
    stateCategory: stateCategory().notNull(),
    startDate: date({ mode: 'string' }),
    endDate: date({ mode: 'string' }),
    remainingDays: dayUnits(),
    estimateDays: dayUnits(),
    parentTitle: text(),
    parentUrl: text(),
    notes: text(),
    isMissingFromLastImport: boolean().notNull().default(false),
  },
  (t) => [
    unique('work_items_organisation_id_source_external_id_unique').on(
      t.organisationId,
      t.source,
      t.externalId,
    ),
    index().on(t.organisationId, t.teamId, t.endDate),
    index().on(t.teamId),
    check('work_items_dates_ordered', sql`${t.endDate} >= ${t.startDate}`),
    check('work_items_remaining_days_non_negative', sql`${t.remainingDays} >= 0`),
    check('work_items_estimate_days_non_negative', sql`${t.estimateDays} >= 0`),
  ],
);

export const allocations = pgTable(
  'allocations',
  {
    ...orgOwned(),
    workItemId: uuid()
      .notNull()
      .references(() => workItems.id, { onDelete: 'cascade' }),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    pinnedPct: dayUnits(),
    startDate: date({ mode: 'string' }),
    endDate: date({ mode: 'string' }),
  },
  (t) => [
    unique('allocations_work_item_id_person_id_unique').on(t.workItemId, t.personId),
    index().on(t.organisationId, t.personId),
    index().on(t.personId),
    check('allocations_dates_ordered', sql`${t.endDate} >= ${t.startDate}`),
    check('allocations_pinned_pct_non_negative', sql`${t.pinnedPct} >= 0`),
  ],
);

export const leaves = pgTable(
  'leaves',
  {
    ...orgOwned(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    fromDate: date({ mode: 'string' }).notNull(),
    toDate: date({ mode: 'string' }).notNull(),
    isHalfFirstDay: boolean().notNull().default(false),
    isHalfLastDay: boolean().notNull().default(false),
    type: text().notNull(),
    status: leaveStatus().notNull(),
    note: text(),
  },
  (t) => [
    index().on(t.organisationId, t.personId, t.fromDate),
    index().on(t.personId),
    check('leaves_dates_ordered', sql`${t.toDate} >= ${t.fromDate}`),
  ],
);

export const stateMappings = pgTable(
  'state_mappings',
  { ...orgOwned(), rawState: text().notNull(), category: stateCategory().notNull() },
  (t) => [unique('state_mappings_organisation_id_raw_state_unique').on(t.organisationId, t.rawState)],
);

export const dailySnapshots = pgTable(
  'daily_snapshots',
  {
    ...orgOwned(),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    date: date({ mode: 'string' }).notNull(),
    available: dayUnits().notNull(),
    load: dayUnits().notNull(),
    leave: dayUnits().notNull(),
    isOverloaded: boolean().notNull(),
    /** Per-item breakdown; its shape is defined (and parsed with zod) by the snapshot job. */
    items: jsonb().$type<unknown>().notNull().default([]),
  },
  (t) => [
    unique('daily_snapshots_person_id_date_unique').on(t.personId, t.date),
    index().on(t.organisationId, t.personId, t.date),
  ],
);

export const userSettings = pgTable(
  'user_settings',
  { ...orgOwned(), clerkUserId: text().notNull(), isReducedMotion: boolean().notNull().default(false) },
  (t) => [unique('user_settings_organisation_id_clerk_user_id_unique').on(t.organisationId, t.clerkUserId)],
);

export const INTEGRATION_PROVIDERS = ['azure_devops'] as const;
export const CONNECTION_STATUSES = ['connected', 'expiring', 'stopped'] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];
export const EFFORT_UNITS = ['hours', 'days'] as const;
export const SYNC_TRIGGERS = ['schedule', 'manual'] as const;
export const SYNC_OUTCOMES = ['ok', 'partial', 'failed'] as const;
export const DEFAULT_START_FIELD = 'Microsoft.VSTS.Scheduling.StartDate';
export const DEFAULT_END_FIELD = 'Microsoft.VSTS.Scheduling.FinishDate';

export const integrationProvider = pgEnum('integration_provider', INTEGRATION_PROVIDERS);
export const connectionStatus = pgEnum('connection_status', CONNECTION_STATUSES);
export const effortUnit = pgEnum('effort_unit', EFFORT_UNITS);
export const syncTrigger = pgEnum('sync_trigger', SYNC_TRIGGERS);
export const syncOutcome = pgEnum('sync_outcome', SYNC_OUTCOMES);

/**
 * A team's connection to Azure DevOps. The personal access token is stored only encrypted (AES-256-GCM:
 * ciphertext, iv and tag, all base64); the app shows its last 4 characters and the expiry date the lead entered.
 */
export const integrationConnections = pgTable(
  'integration_connections',
  {
    ...orgOwned(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    provider: integrationProvider().notNull().default('azure_devops'),
    organizationUrl: text().notNull(),
    project: text().notNull(),
    areaPath: text().notNull(),
    tokenCiphertext: text().notNull(),
    tokenIv: text().notNull(),
    tokenTag: text().notNull(),
    tokenLast4: text().notNull(),
    tokenExpiresOn: date({ mode: 'string' }).notNull(),
    effortUnit: effortUnit().notNull().default('hours'),
    startField: text().notNull().default(DEFAULT_START_FIELD),
    endField: text().notNull().default(DEFAULT_END_FIELD),
    useIterationDates: boolean().notNull().default(true),
    status: connectionStatus().notNull().default('connected'),
    lastSuccessAt: timestamp({ withTimezone: true }),
    lastErrorCode: text(),
  },
  (t) => [
    unique('integration_connections_organisation_id_team_id_provider_unique').on(
      t.organisationId,
      t.teamId,
      t.provider,
    ),
    index().on(t.teamId),
    check('integration_connections_token_last4_length', sql`char_length(${t.tokenLast4}) <= 4`),
  ],
);

/** One row per sync of a connection: when it ran, why, how it ended and what it changed. */
export const syncRuns = pgTable(
  'sync_runs',
  {
    ...orgOwned(),
    connectionId: uuid()
      .notNull()
      .references(() => integrationConnections.id, { onDelete: 'cascade' }),
    startedAt: timestamp({ withTimezone: true }).notNull(),
    finishedAt: timestamp({ withTimezone: true }),
    trigger: syncTrigger().notNull(),
    outcome: syncOutcome().notNull(),
    created: integer().notNull().default(0),
    updated: integer().notNull().default(0),
    markedMissing: integer().notNull().default(0),
    skipped: integer().notNull().default(0),
    errorCode: text(),
  },
  (t) => [
    index().on(t.organisationId, t.connectionId, t.startedAt),
    index().on(t.connectionId),
    check(
      'sync_runs_counts_non_negative',
      sql`${t.created} >= 0 and ${t.updated} >= 0 and ${t.markedMissing} >= 0 and ${t.skipped} >= 0`,
    ),
    check('sync_runs_finished_after_start', sql`${t.finishedAt} >= ${t.startedAt}`),
  ],
);
