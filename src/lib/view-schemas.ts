import { z } from 'zod';

import { LEAVE_STATUSES, STATE_CATEGORIES, WORK_ITEM_SOURCES } from './domain';
import { ISO_DATE_PATTERN, ISO_MONTH_PATTERN } from './iso-patterns';

/** zod pieces shared by the view-model schemas of every feature. */
export { ISO_DATE_PATTERN, ISO_MONTH_PATTERN } from './iso-patterns';

export const isoDateSchema = z.string().regex(ISO_DATE_PATTERN, 'Use a YYYY-MM-DD date');
export const isoMonthSchema = z.string().regex(ISO_MONTH_PATTERN, 'Use a YYYY-MM month');
export const idSchema = z.string().min(1);
export const daysSchema = z.number().finite();
/** A fraction: 0.61 is 61 %. */
export const ratioSchema = z.number().finite().nonnegative();

export const healthSchema = z.enum(['overdue', 'at_risk', 'on_track', 'no_dates']);
export const riskReasonSchema = z.enum([
  'not_started_near_end',
  'leave_in_window',
  'overloaded_in_window',
  'effort_exceeds_capacity',
  'no_available_days',
]);
export const stateCategorySchema = z.enum(STATE_CATEGORIES);
export const leaveStatusSchema = z.enum(LEAVE_STATUSES);
export const workItemSourceSchema = z.enum(WORK_ITEM_SOURCES);

export const teamRefSchema = z.object({ id: idSchema, name: z.string() });

/** Period figures for one person (or the team), as `periodSummary` returns them. */
export const figuresSchema = z.object({
  working: daysSchema,
  leave: daysSchema,
  available: daysSchema,
  load: daysSchema,
  free: daysSchema,
  overloadDays: z.number().int().nonnegative(),
  utilisation: ratioSchema,
});

/** The optional `?team=` parameter every view accepts; absent means the organisation's first team. */
export const teamParamSchema = z.object({ team: z.uuid().optional() });
