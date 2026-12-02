import { parseAsString, parseAsStringLiteral } from 'nuqs/server';

/** The Reports period choices; `month` is the default. */
export const PERIOD_IDS = ['week', 'month', 'custom'] as const;

/**
 * The report's period in the URL (`?period=week`, `?period=custom&from=…&to=…`). Shared by the page (to
 * prefetch the same range) and the screen.
 */
export const reportUrlParsers = {
  period: parseAsStringLiteral(PERIOD_IDS).withDefault('month'),
  from: parseAsString,
  to: parseAsString,
};
