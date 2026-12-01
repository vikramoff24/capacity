import { z } from 'zod';

import { idSchema, isoDateSchema, ratioSchema, teamParamSchema, teamRefSchema } from '@/lib/view-schemas';

export const PERSON_STATUSES = ['on_leave', 'overloaded', 'busy', 'free', 'inactive'] as const;

const personRowSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: z.string(),
  initials: z.string(),
  email: z.string().nullable(),
  role: z.string().nullable(),
  skills: z.array(z.string()),
  capacityPct: z.number().int().min(0).max(100),
  isActive: z.boolean(),
  adoIdentity: z.string().nullable(),
  /** This week's load ÷ available (1.5 = 150 %). */
  thisWeek: ratioSchema,
  status: z.enum(PERSON_STATUSES),
  currentTasks: z.array(
    z.object({ workItemId: idSchema, externalId: z.string().nullable(), title: z.string() }),
  ),
});

export const peopleViewSchema = z.object({
  today: isoDateSchema,
  team: teamRefSchema,
  week: z.object({ from: isoDateSchema, to: isoDateSchema }),
  people: z.array(personRowSchema),
  /** Counts for the filter chips (All, Busy, On leave, Overloaded); `all` counts active people. */
  counts: z.object({
    all: z.number().int().nonnegative(),
    busy: z.number().int().nonnegative(),
    onLeave: z.number().int().nonnegative(),
    overloaded: z.number().int().nonnegative(),
  }),
});

export const peopleParamsSchema = teamParamSchema;
