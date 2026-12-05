/** Public surface of the onboarding feature. */
export { createFirstTeam, type CreateFirstTeamResult } from './actions/create-team-action';
export { LazyFirstTeamSetupScreen } from './components/lazy-first-team-setup-screen';
export {
  canonicalTimeZone,
  DEFAULT_HOURS_PER_DAY,
  DEFAULT_TIMEZONE,
  DEFAULT_WORKING_WEEKDAYS,
  HOURS_STEP,
  MAX_HOURS,
  MIN_HOURS,
  ONBOARDING_COPY,
  resolveTimeZoneOptions,
  TIMEZONE_ALIASES,
  TIMEZONE_OPTIONS,
  type TimeZoneOption,
} from './constants/onboarding-copy';
export { type FirstTeamDestination, useCreateFirstTeam } from './hooks/use-create-first-team';
export {
  createFirstTeamFormSchema,
  type CreateFirstTeamInput,
  createFirstTeamSchema,
  type CreateFirstTeamValues,
  FIRST_TEAM_DEFAULTS,
} from './schema/onboarding-schema';
