import { z } from 'zod';

import { isoDateSchema, stateCategorySchema } from '@/lib/view-schemas';

/** Inputs of the work-item and allocation actions. End-before-start is checked by the action (422). */
const MAX_TITLE = 300;
const MAX_NOTES = 4000;
const MAX_TYPE = 60;
const MAX_DAYS = 9999;
const MAX_PINNED_PCT = 200;

const title = z.string().trim().min(1, 'Enter a title').max(MAX_TITLE);
const days = z.number().min(0).max(MAX_DAYS).nullable();
const notes = z.string().max(MAX_NOTES).nullable();

export const createWorkItemSchema = z.object({
  teamId: z.uuid().optional(),
  title,
  type: z.string().trim().min(1).max(MAX_TYPE).default('Task'),
  stateCategory: stateCategorySchema.default('not_started'),
  start: isoDateSchema.nullable().default(null),
  end: isoDateSchema.nullable().default(null),
  estimateDays: days.default(null),
  remainingDays: days.default(null),
  notes: notes.default(null),
});

export const updateWorkItemSchema = z.object({
  id: z.uuid(),
  title: title.optional(),
  stateCategory: stateCategorySchema.optional(),
  start: isoDateSchema.nullable().optional(),
  end: isoDateSchema.nullable().optional(),
  estimateDays: days.optional(),
  remainingDays: days.optional(),
  notes: notes.optional(),
});

export const allocationShareSchema = z.object({
  personId: z.uuid(),
  /** Pinned share of the person's day in % (50 = half time); `null` follows the effort / flat 100 %. */
  pinnedPct: z.number().min(0).max(MAX_PINNED_PCT).nullable(),
});

export const setAllocationSchema = allocationShareSchema.extend({
  workItemId: z.uuid(),
});

export const saveWorkItemDetailsSchema = updateWorkItemSchema.extend({
  allocations: z.array(allocationShareSchema).default([]),
});

export const removeAllocationSchema = z.object({ id: z.uuid() });

export type CreateWorkItemInput = z.input<typeof createWorkItemSchema>;
export type UpdateWorkItemInput = z.input<typeof updateWorkItemSchema>;
export type SetAllocationInput = z.input<typeof setAllocationSchema>;
export type SaveWorkItemDetailsInput = z.input<typeof saveWorkItemDetailsSchema>;
export type RemoveAllocationInput = z.input<typeof removeAllocationSchema>;
