import { z } from 'zod';

import { isTimeZone } from '@/lib/timezone';
import { stateCategorySchema } from '@/lib/view-schemas';

/** Inputs of the settings actions; the Settings forms use the same schemas. */
const MAX_HOURS_PER_DAY = 24;
const MAX_SKILL = 60;
const MAX_SKILLS = 50;
const MAX_RAW_STATE = 100;
const SATURDAY = 6;

export const updateTeamSettingsSchema = z.object({
  teamId: z.uuid().optional(),
  workingWeekdays: z
    .array(z.number().int().min(0).max(SATURDAY))
    .min(1, 'Pick at least one working day')
    .refine((days) => new Set(days).size === days.length, 'Each day once'),
  hoursPerDay: z.number().positive().max(MAX_HOURS_PER_DAY),
  skills: z.array(z.string().trim().min(1).max(MAX_SKILL)).max(MAX_SKILLS),
  timezone: z.string().refine(isTimeZone, 'Choose a valid time zone'),
});

export const setStateMappingSchema = z.object({
  rawState: z.string().trim().min(1).max(MAX_RAW_STATE),
  category: stateCategorySchema,
});

export const addStateMappingSchema = setStateMappingSchema;

export const setUserSettingsSchema = z.object({ reduceMotion: z.boolean() });

export type UpdateTeamSettingsInput = z.input<typeof updateTeamSettingsSchema>;
export type SetStateMappingInput = z.input<typeof setStateMappingSchema>;
export type AddStateMappingInput = z.input<typeof addStateMappingSchema>;
export type SetUserSettingsInput = z.input<typeof setUserSettingsSchema>;
