import { z } from 'zod';

import { MESSAGES } from '@/lib/errors';
import { isoDateSchema } from '@/lib/view-schemas';

import { LEAVE_TYPES } from '../constants/leave-copy';

const orderedDates = (v: { from: string; to: string }) => v.to >= v.from;
const ORDERED_ERROR = { path: ['to'], message: MESSAGES.endBeforeStart };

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
  .refine(orderedDates, ORDERED_ERROR);

export type AddLeaveFormValues = z.infer<typeof addLeaveFormSchema>;

/** The Edit leave inline form (allows existing imported leave type labels too). */
export const editLeaveFormSchema = z
  .object({
    type: z.string().trim().min(1, 'Choose a leave type').max(60),
    from: isoDateSchema,
    to: isoDateSchema,
    halfLast: z.boolean(),
    status: z.enum(['approved', 'pending']),
  })
  .refine(orderedDates, ORDERED_ERROR);

export type EditLeaveFormValues = z.infer<typeof editLeaveFormSchema>;

/** The Add / Edit holiday form. */
export const addHolidayFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  date: isoDateSchema,
  half: z.boolean(),
});

export type AddHolidayFormValues = z.infer<typeof addHolidayFormSchema>;
