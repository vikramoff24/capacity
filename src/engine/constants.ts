/** Value of a full working day, in day units. */
export const FULL_DAY = 1;
/** Value of a half working day (half holiday or half-day leave), in day units. */
export const HALF_DAY = 0.5;
/** Value of a non-working day (weekend or full holiday). */
export const NO_DAY = 0;

/** Default working week: Monday to Friday (0 = Sunday … 6 = Saturday). */
export const DEFAULT_WORKING_WEEKDAYS = [1, 2, 3, 4, 5];
/** Default hours in a working day; stored, unused in the UI. */
export const DEFAULT_HOURS_PER_DAY = 8;

/** Day figures are rounded to this many decimal places (matches the `numeric(6,2)` columns). */
export const DAY_DECIMALS = 2;
/** Capacity is stored as a percentage; divide by this to get a fraction. */
export const PERCENT = 100;

/** A not-started item is at risk when its end is this many working days after today or fewer. */
export const NEAR_END_WORKING_DAYS = 2;
