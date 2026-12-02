import { z } from 'zod';

import {
  daysSchema,
  healthSchema,
  idSchema,
  isoDateSchema,
  isoMonthSchema,
  leaveStatusSchema,
  teamParamSchema,
  teamRefSchema,
} from '@/lib/view-schemas';

const leaveRowSchema = z.object({
  id: idSchema,
  personId: idSchema,
  name: z.string(),
  from: isoDateSchema,
  to: isoDateSchema,
  halfFirst: z.boolean(),
  halfLast: z.boolean(),
  type: z.string(),
  status: leaveStatusSchema,
  /** Working days the leave takes (half days count 0.5). */
  workingDays: daysSchema,
});

const stripDaySchema = z.object({
  date: isoDateSchema,
  isWorkingDay: z.boolean(),
  holiday: z.string().nullable(),
  away: z.array(z.object({ personId: idSchema, status: leaveStatusSchema })),
});

export const leaveViewSchema = z.object({
  today: isoDateSchema,
  month: isoMonthSchema,
  team: teamRefSchema,
  /** Approved leave days across the team in the month (the canvas subtitle). */
  leaveDays: daysSchema,
  people: z.array(z.object({ id: idSchema, name: z.string() })),
  /** Leave overlapping the month, earliest first. */
  leaves: z.array(leaveRowSchema),
  holidays: z.array(z.object({ date: isoDateSchema, name: z.string(), half: z.boolean() })),
  days: z.array(stripDaySchema),
});

export const leaveParamsSchema = teamParamSchema.extend({ month: isoMonthSchema.optional() });

/** What `leaveImpact` returns: the leave's working days and the tasks it touches, with their health. */
export const leaveImpactSchema = z.object({
  workingDays: daysSchema,
  affected: z.array(
    z.object({ itemId: idSchema, label: z.string(), end: isoDateSchema, health: healthSchema }),
  ),
});
