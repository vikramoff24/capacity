import { z } from 'zod';

import { idSchema, isoDateSchema, stateCategorySchema, teamParamSchema } from '@/lib/view-schemas';

const weekday = z.number().int().min(0).max(6);

export const settingsViewSchema = z.object({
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
});

export const settingsParamsSchema = teamParamSchema;
