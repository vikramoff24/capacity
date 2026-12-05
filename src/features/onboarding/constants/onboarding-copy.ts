import { DEFAULT_HOURS_PER_DAY, DEFAULT_TIMEZONE, DEFAULT_WORKING_WEEKDAYS } from '@/lib/domain';
import { isTimeZone } from '@/lib/timezone';

export { DEFAULT_HOURS_PER_DAY, DEFAULT_TIMEZONE, DEFAULT_WORKING_WEEKDAYS };

/** Hours in a working day step by half an hour between these bounds (matches Settings). */
export const HOURS_STEP = 0.5;
export const MIN_HOURS = 4;
export const MAX_HOURS = 12;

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

/** Includes a valid browser-detected time zone at the top when it is not in the preset list. */
export function resolveTimeZoneOptions(selectedZone?: string): readonly TimeZoneOption[] {
  const normalized = selectedZone ? canonicalTimeZone(selectedZone) : undefined;
  if (!normalized || !isTimeZone(normalized)) return TIMEZONE_OPTIONS;
  if (TIMEZONE_OPTIONS.some((option) => option.value === normalized)) return TIMEZONE_OPTIONS;
  return [{ value: normalized, label: normalized }, ...TIMEZONE_OPTIONS];
}

/** Every string shown on the first-team setup screen (docs/engineering-standards.md § 6). */
export const ONBOARDING_COPY = {
  brand: 'Capacity',
  pageTitle: 'Set up your team',
  pageSubtitle: 'Add your team’s name, working week and time zone before planning capacity.',
  cardTitle: 'Your first team',
  cardAside: 'Editable later in Settings',
  teamName: 'Team name',
  teamNamePlaceholder: 'e.g. Frontend',
  teamNameHint: 'You can rename this team or adjust defaults any time in Settings.',
  workingWeek: 'Working week',
  days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  hours: 'Hours in a working day',
  hoursHint: 'Used when hours are switched on later',
  fewerHours: 'Fewer hours',
  moreHours: 'More hours',
  timezone: 'Time zone',
  timezoneHint: 'Used for working days, leave dates and today’s checks.',
  skills: 'Skills (optional)',
  skillsPlaceholder: 'e.g. React',
  newSkill: 'New skill',
  saveSkill: 'Add',
  removeSkill: (skill: string) => `Remove ${skill}`,
  submit: 'Create team',
  submitting: 'Creating team…',
  submitAndImport: 'Create & import tracker',
  created: 'Team created · ready to plan',
} as const;
