import { z } from 'zod';

import { figuresSchema, idSchema, isoDateSchema, teamParamSchema, teamRefSchema } from '@/lib/view-schemas';

export const reportsViewSchema = z.object({
  today: isoDateSchema,
  from: isoDateSchema,
  to: isoDateSchema,
  team: teamRefSchema,
  /** The team row: sums of the people rows; `people` is the headcount. */
  totals: figuresSchema.extend({ people: z.number().int().nonnegative() }),
  people: z.array(figuresSchema.extend({ personId: idSchema, name: z.string() })),
});

/** A report covers at most a year (Reports offers week, month and custom ranges). */
export const MAX_REPORT_DAYS = 366;

export const reportsParamsSchema = teamParamSchema.extend({
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});
