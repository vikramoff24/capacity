import { z } from 'zod';

import { CONNECTION_STATUSES, SYNC_OUTCOMES, SYNC_TRIGGERS } from '@/lib/domain';
import { idSchema, isoDateSchema, stateCategorySchema, teamParamSchema } from '@/lib/view-schemas';

const weekday = z.number().int().min(0).max(6);
const count = z.number().int().nonnegative();

/** One row of "Recent syncs": a `sync_runs` row as Settings shows it. */
export const syncRunViewSchema = z.object({
  id: idSchema,
  startedAt: z.iso.datetime({ offset: true }),
  finishedAt: z.iso.datetime({ offset: true }).nullable(),
  trigger: z.enum(SYNC_TRIGGERS),
  outcome: z.enum(SYNC_OUTCOMES),
  created: count,
  updated: count,
  markedMissing: count,
  errorCode: z.string().nullable(),
});

export const connectionViewSchema = z.object({
  organizationUrl: z.string(),
  project: z.string(),
  areaPath: z.string(),
  tokenLast4: z.string().max(4),
  tokenExpiresOn: isoDateSchema,
  status: z.enum(CONNECTION_STATUSES),
  startField: z.string(),
  endField: z.string(),
  useIterationDates: z.boolean(),
  lastSuccessAt: z.iso.datetime({ offset: true }).nullable(),
  lastErrorCode: z.string().nullable(),
  /** The last 5 runs, newest first. */
  recentRuns: z.array(syncRunViewSchema),
});

export const settingsViewSchema = z.object({
  /** Today in the team's timezone (`APP_TODAY` overrides it): token expiry is counted from it. */
  today: isoDateSchema,
  team: z.object({
    id: idSchema,
    name: z.string(),
    timezone: z.string(),
    /** 0 = Sunday … 6 = Saturday. */
    workingWeekdays: z.array(weekday),
    hoursPerDay: z.number().positive(),
    skills: z.array(z.string()),
    peopleCount: z.number().int().nonnegative(),
  }),
  holidayCalendar: z.object({ id: idSchema, name: z.string() }).nullable(),
  holidays: z.array(z.object({ date: isoDateSchema, name: z.string(), half: z.boolean() })),
  /** Raw state → category: the organisation's own rows plus the defaults it has not overridden. */
  stateMappings: z.array(
    z.object({ rawState: z.string(), category: stateCategorySchema, isDefault: z.boolean() }),
  ),
  user: z.object({ reduceMotion: z.boolean() }),
  /** The team's Azure DevOps connection (never the token: only its last 4 characters), or `null`. */
  connection: connectionViewSchema.nullable(),
});

export const settingsParamsSchema = teamParamSchema;
