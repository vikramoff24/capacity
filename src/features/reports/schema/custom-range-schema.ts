import { z } from 'zod';

import { MESSAGES } from '@/lib/errors';
import { isoDateSchema } from '@/lib/view-schemas';

/** The Reports custom range form: an inclusive from–to. */
export const customRangeSchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine((v) => v.to >= v.from, { path: ['to'], message: MESSAGES.endBeforeStart });

export type CustomRangeValues = z.infer<typeof customRangeSchema>;
