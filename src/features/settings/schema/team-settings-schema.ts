import { z } from 'zod';

import { isTimeZone } from '@/lib/timezone';

export const MAX_TEAM_NAME = 80;
const MAX_HOURS_PER_DAY = 24;
const MAX_SKILL = 60;
const MAX_SKILLS = 50;
const SATURDAY = 6;

export interface TimeZoneOption {
  value: string;
  label: string;
}

export const TIMEZONE_OPTIONS: readonly TimeZoneOption[] = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'UTC', label: 'UTC' },
] as const;

export const TIMEZONE_ALIASES: Readonly<Record<string, string>> = {
  'Asia/Calcutta': 'Asia/Kolkata',
};

/** Maps legacy IANA aliases such as `Asia/Calcutta` to their canonical zone (`Asia/Kolkata`). */
export const canonicalTimeZone = (zone: string): string => TIMEZONE_ALIASES[zone] ?? zone;

/** Includes a valid team time zone at the top when it is not in the preset list. */
export function resolveTimeZoneOptions(selectedZone?: string): readonly TimeZoneOption[] {
  const normalized = selectedZone ? canonicalTimeZone(selectedZone) : undefined;
  if (!normalized || !isTimeZone(normalized)) return TIMEZONE_OPTIONS;
  if (TIMEZONE_OPTIONS.some((option) => option.value === normalized)) return TIMEZONE_OPTIONS;
  return [{ value: normalized, label: normalized }, ...TIMEZONE_OPTIONS];
}

/** Validates team name, time zone, working week, hours per day and skills. */
export const saveTeamSettingsSchema = z.object({
  teamId: z.uuid().optional(),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a team name')
    .max(MAX_TEAM_NAME, 'Team name must be 80 characters or fewer'),
  workingWeekdays: z
    .array(z.number().int().min(0).max(SATURDAY))
    .min(1, 'Pick at least one working day')
    .refine((days) => new Set(days).size === days.length, 'Each day once'),
  hoursPerDay: z.number().positive().max(MAX_HOURS_PER_DAY),
  skills: z.array(z.string().trim().min(1).max(MAX_SKILL)).max(MAX_SKILLS),
  timezone: z.string().trim().refine(isTimeZone, 'Choose a valid time zone'),
});

export const teamSettingsFormSchema = saveTeamSettingsSchema.omit({ teamId: true });

export type SaveTeamSettingsInput = z.input<typeof saveTeamSettingsSchema>;
export type TeamSettingsFormValues = z.infer<typeof teamSettingsFormSchema>;
