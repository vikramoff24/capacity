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
  /** What the manager summary and the "Overload days" tile name (canvas "Reports"). */
  insights: z.object({
    /** Open items past their end date, as of today. */
    overdue: z.number().int().nonnegative(),
    /** At-risk items, and how many of them are at risk because of leave. */
    atRisk: z.number().int().nonnegative(),
    atRiskFromLeave: z.number().int().nonnegative(),
    /** People with overloaded days in the range, and those days (past days from snapshots). */
    overloads: z.array(z.object({ personId: idSchema, name: z.string(), days: z.array(isoDateSchema) })),
  }),
});

/** A report covers at most a year (Reports offers week, month and custom ranges). */
export const MAX_REPORT_DAYS = 366;

export const reportsParamsSchema = teamParamSchema.extend({
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});
