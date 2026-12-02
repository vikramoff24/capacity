import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

/** Azure DevOps connections and their sync runs (Task 12). */
import {
  CONNECTION_STATUSES,
  DEFAULT_END_FIELD,
  DEFAULT_START_FIELD,
  EFFORT_UNITS,
  INTEGRATION_PROVIDERS,
  SYNC_OUTCOMES,
  SYNC_TRIGGERS,
} from '@/lib/domain';

import { orgOwned } from './schema-base';
import { teams } from './schema-core';

/** The enumerations and defaults live in `@/lib/domain` (browser-safe); re-exported for existing imports. */
export {
  CONNECTION_STATUSES,
  type ConnectionStatus,
  DEFAULT_END_FIELD,
  DEFAULT_START_FIELD,
  EFFORT_UNITS,
  INTEGRATION_PROVIDERS,
  SYNC_OUTCOMES,
  SYNC_TRIGGERS,
} from '@/lib/domain';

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
