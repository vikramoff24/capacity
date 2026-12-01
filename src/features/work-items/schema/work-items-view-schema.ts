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

export const WORK_ITEMS_TABS = ['scheduled', 'backlog'] as const;

const assigneeSchema = z.object({
  allocationId: idSchema,
  personId: idSchema,
  name: z.string(),
  pinnedPct: z.number().nonnegative().nullable(),
  start: isoDateSchema.nullable(),
  end: isoDateSchema.nullable(),
});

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
});

export const workItemsParamsSchema = teamParamSchema.extend({
  tab: z.enum(WORK_ITEMS_TABS).default('scheduled'),
});
