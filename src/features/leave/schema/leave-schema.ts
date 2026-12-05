import { z } from 'zod';

import { isoDateSchema, leaveStatusSchema } from '@/lib/view-schemas';

/** Inputs of the leave and holiday actions; the Add leave form uses `createLeaveSchema`. */
const MAX_TYPE = 60;
const MAX_NOTE = 500;
const MAX_NAME = 120;

export const createLeaveSchema = z.object({
  personId: z.uuid(),
  from: isoDateSchema,
  to: isoDateSchema,
  halfFirst: z.boolean().default(false),
  halfLast: z.boolean().default(false),
  type: z.string().trim().min(1, 'Choose a leave type').max(MAX_TYPE),
  status: leaveStatusSchema.default('approved'),
  note: z.string().max(MAX_NOTE).nullable().default(null),
});

export const updateLeaveSchema = z.object({
  id: z.uuid(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  halfFirst: z.boolean().optional(),
  halfLast: z.boolean().optional(),
  type: z.string().trim().min(1).max(MAX_TYPE).optional(),
  status: leaveStatusSchema.optional(),
  note: z.string().max(MAX_NOTE).nullable().optional(),
});

export const updateLeaveStatusSchema = z.object({
  id: z.uuid(),
  status: leaveStatusSchema,
});

export const deleteLeaveSchema = z.object({
  id: z.uuid(),
});

export const createHolidaySchema = z.object({
  teamId: z.uuid().optional(),
  date: isoDateSchema,
  name: z.string().trim().min(1, 'Enter a name').max(MAX_NAME),
  half: z.boolean().default(false),
});

export const updateHolidaySchema = z.object({
  teamId: z.uuid().optional(),
  originalDate: isoDateSchema,
  date: isoDateSchema.optional(),
  name: z.string().trim().min(1, 'Enter a name').max(MAX_NAME).optional(),
  half: z.boolean().optional(),
});

export const deleteHolidaySchema = z.object({
  teamId: z.uuid().optional(),
  date: isoDateSchema,
});

export type CreateLeaveInput = z.input<typeof createLeaveSchema>;
export type UpdateLeaveInput = z.input<typeof updateLeaveSchema>;
export type UpdateLeaveStatusInput = z.input<typeof updateLeaveStatusSchema>;
export type DeleteLeaveInput = z.input<typeof deleteLeaveSchema>;
export type CreateHolidayInput = z.input<typeof createHolidaySchema>;
export type UpdateHolidayInput = z.input<typeof updateHolidaySchema>;
export type DeleteHolidayInput = z.input<typeof deleteHolidaySchema>;

/** The Add leave form's draft, sent to `leaveImpact` to show what the leave would affect. */
export const leaveImpactInputSchema = z.object({
  teamId: z.uuid().optional(),
  personId: z.string().min(1),
  from: isoDateSchema,
  to: isoDateSchema,
  halfLast: z.boolean().default(false),
  status: leaveStatusSchema.default('approved'),
});

export type LeaveImpactInput = z.input<typeof leaveImpactInputSchema>;
