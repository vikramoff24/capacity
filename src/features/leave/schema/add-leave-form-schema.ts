import { z } from 'zod';

import { MESSAGES } from '@/lib/errors';
import { isoDateSchema } from '@/lib/view-schemas';

import { LEAVE_TYPES } from '../constants/leave-copy';

/** The Add leave form (react-hook-form); on save it becomes a `createLeave` input. */
export const addLeaveFormSchema = z
  .object({
    personId: z.string().min(1, 'Choose a person'),
    type: z.enum(LEAVE_TYPES),
    from: isoDateSchema,
    to: isoDateSchema,
    halfLast: z.boolean(),
    status: z.enum(['approved', 'pending']),
  })
  .refine((v) => v.to >= v.from, { path: ['to'], message: MESSAGES.endBeforeStart });

export type AddLeaveFormValues = z.infer<typeof addLeaveFormSchema>;

/** The Add holiday form. */
export const addHolidayFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  date: isoDateSchema,
  half: z.boolean(),
});

export type AddHolidayFormValues = z.infer<typeof addHolidayFormSchema>;
