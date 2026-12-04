import { z } from 'zod';

import { DEFAULT_HOURS_PER_DAY, DEFAULT_TIMEZONE, DEFAULT_WORKING_WEEKDAYS } from '@/lib/domain';
import { isTimeZone } from '@/lib/timezone';

export const MAX_TEAM_NAME = 80;
export const MAX_HOURS_PER_DAY = 24;
export const MAX_SKILL = 60;
export const MAX_SKILLS = 50;
const SATURDAY = 6;
const WEEKDAYS_COUNT = 7;

const skillsField = z.array(z.string().trim().min(1).max(MAX_SKILL)).max(MAX_SKILLS);

/** Validates first-team creation inputs on both the server action and the setup form. */
export const createFirstTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a team name')
    .max(MAX_TEAM_NAME, 'Team name must be 80 characters or fewer'),
  timezone: z.string().trim().refine(isTimeZone, 'Choose a valid time zone'),
  workingWeekdays: z
    .array(z.number().int().min(0).max(SATURDAY))
    .min(1, 'Pick at least one working day')
    .max(WEEKDAYS_COUNT, 'Pick at most 7 working days')
    .refine((days) => new Set(days).size === days.length, 'Each day once'),
  hoursPerDay: z
    .number({ error: 'Enter hours between 0.5 and 24' })
    .positive('Hours per day must be more than 0')
    .max(MAX_HOURS_PER_DAY, 'Hours per day must be 24 or fewer'),
  skills: skillsField.default([]),
});

export const createFirstTeamFormSchema = createFirstTeamSchema.extend({
  skills: skillsField,
});

export type CreateFirstTeamInput = z.input<typeof createFirstTeamSchema>;
export type CreateFirstTeamValues = z.output<typeof createFirstTeamSchema>;

export const FIRST_TEAM_DEFAULTS: CreateFirstTeamValues = {
  name: '',
  timezone: DEFAULT_TIMEZONE,
  workingWeekdays: [...DEFAULT_WORKING_WEEKDAYS],
  hoursPerDay: DEFAULT_HOURS_PER_DAY,
  skills: [],
};
