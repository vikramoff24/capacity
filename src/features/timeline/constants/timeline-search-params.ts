import { createLoader, createParser, parseAsString } from 'nuqs/server';

import { ISO_DATE_PATTERN, ISO_MONTH_PATTERN } from '@/lib/iso-patterns';

/** A `?…=` value that must match `pattern`; anything else reads as absent. */
const matching = (pattern: RegExp) =>
  createParser({
    parse: (value: string) => (pattern.test(value) ? value : null),
    serialize: (value: string) => value,
  });

/**
 * The Timeline's URL state (`?person=aditiya&month=2026-11&day=2026-11-12`): the selected person (slug or id),
 * the month shown and the day picked in the grid. Shared by the page (server prefetch) and the screen.
 */
export const timelineSearchParams = {
  person: parseAsString,
  month: matching(ISO_MONTH_PATTERN),
  day: matching(ISO_DATE_PATTERN),
};

export const loadTimelineSearchParams = createLoader(timelineSearchParams);
