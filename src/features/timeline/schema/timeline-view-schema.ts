import { z } from 'zod';

import {
  daysSchema,
  figuresSchema,
  healthSchema,
  idSchema,
  isoDateSchema,
  isoMonthSchema,
  riskReasonSchema,
  teamParamSchema,
  teamRefSchema,
} from '@/lib/view-schemas';

export const DAY_KINDS = ['assigned', 'free', 'leave', 'holiday', 'weekend'] as const;

const timelinePersonSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: z.string(),
  initials: z.string(),
  role: z.string().nullable(),
  skills: z.array(z.string()),
  /** What to flag next to the name this month. */
  flag: z.enum(['overloaded', 'on_leave']).nullable(),
});

/** One cell of the month grid; `pct` is load ÷ available × 100 (200 = double-booked). */
const timelineDaySchema = z.object({
  date: isoDateSchema,
  kind: z.enum(DAY_KINDS),
  pct: z.number().int().nonnegative(),
  load: daysSchema,
  available: daysSchema,
  overloaded: z.boolean(),
  tentative: z.boolean(),
  isToday: z.boolean(),
  holiday: z.string().nullable(),
});

const timelineTaskSchema = z.object({
  workItemId: idSchema,
  externalId: z.string().nullable(),
  title: z.string(),
  start: isoDateSchema.nullable(),
  end: isoDateSchema.nullable(),
  health: healthSchema,
  reasons: z.array(riskReasonSchema),
});

export const timelineViewSchema = z.object({
  today: isoDateSchema,
  month: isoMonthSchema,
  team: teamRefSchema,
  people: z.array(timelinePersonSchema),
  /** The selected person; `null` only when the team has nobody active. */
  person: timelinePersonSchema.nullable(),
  figures: figuresSchema,
  days: z.array(timelineDaySchema),
  tasks: z.array(timelineTaskSchema),
});

export const timelineParamsSchema = teamParamSchema.extend({
  /** A person id or slug (`aditiya`); absent means the first active person. */
  person: z.string().min(1).max(200).optional(),
  month: isoMonthSchema.optional(),
});
