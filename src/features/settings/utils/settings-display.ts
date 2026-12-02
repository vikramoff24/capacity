import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { formatDay } from '@/lib/format';

import { MINUTES_PER_HOUR, MS_PER_MINUTE, SETTINGS_COPY } from '../constants/settings-copy';
import type { ConnectionView, SyncRunView } from '../types/settings-view';

const COPY = SETTINGS_COPY.ado;
const MS_PER_DAY = 86_400_000;
const YEAR_DIGITS = 4;

/** "just now", "4 min ago", "3 h ago" from an ISO instant to `now` (ms). */
export function agoText(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / MS_PER_MINUTE);
  if (minutes < 1) return COPY.justNow;
  if (minutes < MINUTES_PER_HOUR) return COPY.minutesAgo(minutes);
  return COPY.hoursAgo(Math.floor(minutes / MINUTES_PER_HOUR));
}

/** The status line under the buttons: "Synced 2 min ago · checks every 5 min". */
export const syncStatusText = (connection: Pick<ConnectionView, 'lastSuccessAt'>, now: number): string =>
  connection.lastSuccessAt === null ? COPY.neverSynced : COPY.synced(agoText(connection.lastSuccessAt, now));

/** Whole days from `today` to the token's expiry date (both `YYYY-MM-DD`). */
export const daysUntil = (today: string, date: string): number =>
  Math.round((Date.parse(date) - Date.parse(today)) / MS_PER_DAY);

/** "9 Dec" (or "9 Dec 2027" in another year than `today`'s). */
export const shortDate = (date: string, today: string): string =>
  formatDay(date, Number(today.slice(0, YEAR_DIGITS)));

/** A run's time of day in the team's timezone: "23:02". */
export const runTime = (run: Pick<SyncRunView, 'startedAt'>, timezone: string): string =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(
    new Date(run.startedAt),
  );

/** What a run did: "3 tasks updated", "No changes", "Failed", "Running…". */
export function runResult(run: SyncRunView): string {
  if (run.finishedAt === null) return COPY.run.running;
  if (run.outcome === 'failed') return COPY.run.failed;
  const changed = run.created + run.updated;
  const missing = run.markedMissing > 0 ? COPY.run.missing(run.markedMissing) : '';
  return `${changed === 0 ? COPY.run.none : COPY.run.changes(changed)}${missing}`;
}

/** "Start / Finish Date" for the default fields, else the two field reference names. */
export const dateFieldsText = (c: Pick<ConnectionView, 'startField' | 'endField'>): string =>
  c.startField === DEFAULT_START_FIELD && c.endField === DEFAULT_END_FIELD
    ? COPY.tiles.defaultDates
    : `${c.startField} / ${c.endField}`;

/** The token tile: "•••• abcd · expires 28 Feb", or "expired" once the date has passed. */
export const tokenText = (c: Pick<ConnectionView, 'tokenLast4' | 'tokenExpiresOn'>, today: string): string =>
  c.tokenExpiresOn < today
    ? COPY.tiles.expired(c.tokenLast4)
    : COPY.tiles.tokenValue(c.tokenLast4, shortDate(c.tokenExpiresOn, today));
