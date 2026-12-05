import { z } from 'zod';

import { isIsoCalendarDate } from '@/lib/iso-dates';
import {
  daysSchema,
  figuresSchema,
  idSchema,
  isoDateSchema,
  isoMonthSchema,
  leaveStatusSchema,
  ratioSchema,
  riskReasonSchema,
  teamParamSchema,
  teamRefSchema,
} from '@/lib/view-schemas';

const personFreeSchema = z.object({ personId: idSchema, name: z.string(), free: daysSchema });

const personLoadSchema = z.object({
  personId: idSchema,
  name: z.string(),
  utilisation: ratioSchema,
  load: daysSchema,
  available: daysSchema,
});

/** One entry of "Needs attention": an item (overdue or at risk) or an overloaded person. */
export const attentionEntrySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('overdue'),
    workItemId: idSchema,
    externalId: z.string().nullable(),
    title: z.string(),
    end: isoDateSchema,
    assignees: z.array(z.string()),
  }),
  z.object({
    kind: z.literal('at_risk'),
    workItemId: idSchema,
    externalId: z.string().nullable(),
    title: z.string(),
    end: isoDateSchema.nullable(),
    assignees: z.array(z.string()),
    reasons: z.array(riskReasonSchema),
  }),
  z.object({
    kind: z.literal('overloaded'),
    personId: idSchema,
    name: z.string(),
    days: z.array(isoDateSchema),
    /** Highest load ÷ available on those days (2 = 200%). */
    peak: ratioSchema,
  }),
]);

const awaySchema = z.object({
  leaveId: idSchema,
  personId: idSchema,
  name: z.string(),
  from: isoDateSchema,
  to: isoDateSchema,
  type: z.string(),
  status: leaveStatusSchema,
});

const weekDaySchema = z.object({
  date: isoDateSchema,
  isToday: z.boolean(),
  isWorkingDay: z.boolean(),
  holiday: z.string().nullable(),
  available: daysSchema,
  load: daysSchema,
  peopleOnLeave: z.number().int().nonnegative(),
});

export const overviewViewSchema = z.object({
  today: isoDateSchema,
  todayIsWorkingDay: z.boolean(),
  todayHoliday: z.string().nullable(),
  team: teamRefSchema,
  kpis: z.object({
    teamSize: z.number().int().nonnegative(),
    onLeaveToday: z.number().int().nonnegative(),
    overloadedThisWeek: z.number().int().nonnegative(),
    needAttention: z.number().int().nonnegative(),
  }),
  freeNextTwoWeeks: z.object({ from: isoDateSchema, to: isoDateSchema, people: z.array(personFreeSchema) }),
  teamLoad: z.object({
    month: isoMonthSchema,
    utilisation: ratioSchema,
    /** The team's month figures (Assigned / Leave / Free capacity under the greeting). */
    figures: figuresSchema,
    people: z.array(personLoadSchema),
  }),
  capacityThisWeek: figuresSchema.extend({ from: isoDateSchema, to: isoDateSchema }),
  needsAttention: z.array(attentionEntrySchema),
  awayThisWeek: z.array(awaySchema),
  week: z.array(weekDaySchema),
});

export const overviewParamsSchema = teamParamSchema.extend({
  week: isoDateSchema.refine(isIsoCalendarDate, 'Use a valid calendar date').optional(),
});
