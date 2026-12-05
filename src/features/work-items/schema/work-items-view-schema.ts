import { z } from 'zod';

import {
  daysSchema,
  healthSchema,
  idSchema,
  isoDateSchema,
  riskReasonSchema,
  stateCategorySchema,
  teamParamSchema,
  teamRefSchema,
  workItemSourceSchema,
} from '@/lib/view-schemas';

import { WORK_ITEMS_TABS } from '../constants/work-items-tabs';

export { WORK_ITEMS_TABS };

const assigneeSchema = z.object({
  allocationId: idSchema,
  personId: idSchema,
  name: z.string(),
  pinnedPct: z.number().nonnegative().nullable(),
  start: isoDateSchema.nullable(),
  end: isoDateSchema.nullable(),
});

const windowSchema = z.object({ start: isoDateSchema, end: isoDateSchema });

const workItemRowSchema = z.object({
  id: idSchema,
  externalId: z.string().nullable(),
  title: z.string(),
  source: workItemSourceSchema,
  url: z.string().nullable(),
  type: z.string(),
  rawState: z.string(),
  stateCategory: stateCategorySchema,
  start: isoDateSchema.nullable(),
  end: isoDateSchema.nullable(),
  remainingDays: daysSchema.nullable(),
  estimateDays: daysSchema.nullable(),
  notes: z.string().nullable(),
  parentTitle: z.string().nullable(),
  isMissingFromLastImport: z.boolean(),
  /** Dates, state and assignee come from Azure DevOps and are read-only here (plan, Global Constraints). */
  isReadOnly: z.boolean(),
  assignees: z.array(assigneeSchema),
  health: healthSchema,
  reasons: z.array(riskReasonSchema),
  /** The ‹ › one-working-day nudge; `null` for Azure DevOps items and items without both dates. */
  nudge: z.object({ earlier: windowSchema, later: windowSchema }).nullable(),
  /** Average share of an assignee's available day the item takes (100 = a full day); `null` unscheduled. */
  dailyLoadPct: z.number().int().nonnegative().nullable(),
});

const count = z.number().int().nonnegative();

export const workItemsViewSchema = z.object({
  today: isoDateSchema,
  team: teamRefSchema,
  tab: z.enum(WORK_ITEMS_TABS),
  counts: z.object({ scheduled: count, backlog: count }),
  healthCounts: z.object({ overdue: count, at_risk: count, on_track: count, no_dates: count }),
  items: z.array(workItemRowSchema),
  /** People who can be assigned (active, by name). */
  people: z.array(z.object({ id: idSchema, name: z.string() })),
  /** Whole minutes since the last successful Azure DevOps sync; `null` when the team has never synced. */
  syncedMinutesAgo: z.number().int().nonnegative().nullable(),
  /** True when the team has a saved Azure DevOps connection. */
  isConnected: z.boolean().default(true),
});

export const workItemsParamsSchema = teamParamSchema.extend({
  tab: z.enum(WORK_ITEMS_TABS).default('scheduled'),
});
