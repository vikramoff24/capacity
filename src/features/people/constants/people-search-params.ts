import { parseAsString, parseAsStringLiteral } from 'nuqs/server';

/** The People filter chips, as they appear in `?filter=` (canvas: All, Busy, On leave, Overloaded, Free, Inactive). */
export const PEOPLE_FILTERS = ['all', 'busy', 'on-leave', 'overloaded', 'free', 'inactive'] as const;
export type PeopleFilter = (typeof PEOPLE_FILTERS)[number];

/** The People screen's URL state: `?filter=on-leave&q=react`. */
export const peopleSearchParams = {
  filter: parseAsStringLiteral(PEOPLE_FILTERS).withDefault('all'),
  q: parseAsString.withDefault(''),
};
