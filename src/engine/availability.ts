import { workingDayValue } from './calendar';
import { DAY_DECIMALS, FULL_DAY, HALF_DAY, NO_DAY, PERCENT } from './constants';
import type { EngineInput, ISODate, Leave, Person } from './types';

const DAY_SCALE = 10 ** DAY_DECIMALS;

/** Rounds a day figure to `DAY_DECIMALS` places, removing float noise such as 0.7 − 0.5. */
export function roundDays(value: number): number {
  return Math.round(value * DAY_SCALE) / DAY_SCALE;
}

/** Leave taken by one leave record on `d`: a half on a half-flagged first or last day, else a full day. */
function leaveValue(leave: Leave, d: ISODate): number {
  if (d < leave.from || d > leave.to) return NO_DAY;
  const half = (d === leave.from && leave.halfFirst) || (d === leave.to && leave.halfLast);
  return half ? HALF_DAY : FULL_DAY;
}

export interface LeaveQuery {
  personId: string;
  d: ISODate;
  statuses: Leave['status'][];
}

/**
 * Leave (0, 0.5 or 1) a person has on `d` from records with one of `statuses`.
 * Overlapping records count once: the largest value wins. Ignores whether `d` is a working day.
 * Takes a query object because the standards allow at most 3 parameters.
 */
export function leaveOn(leaves: Leave[], { personId, d, statuses }: LeaveQuery): number {
  return leaves
    .filter((l) => l.personId === personId && statuses.includes(l.status))
    .reduce((max, l) => Math.max(max, leaveValue(l, d)), NO_DAY);
}

/** The person with `personId`; throws a RangeError when there is none. */
function findPerson(input: EngineInput, personId: string): Person {
  const person = input.people.find((p) => p.id === personId);
  if (!person) throw new RangeError(`Unknown person: ${personId}`);
  return person;
}

/**
 * Days a person can work on `d`: working-day value × capacity − approved leave, floored at 0
 * and rounded to `DAY_DECIMALS`. Pending and rejected leave are not subtracted. The `active`
 * flag is not checked; callers decide whom to include.
 */
export function availableOn(input: EngineInput, personId: string, d: ISODate): number {
  const person = findPerson(input, personId);
  const capacity = (workingDayValue(input.calendar, d) * person.capacityPct) / PERCENT;
  const leave = leaveOn(input.leaves, { personId, d, statuses: ['approved'] });
  return roundDays(Math.max(NO_DAY, capacity - leave));
}

/** True when the person has pending leave on a working day (shown as tentative, not subtracted). */
export function tentativeOn(input: EngineInput, personId: string, d: ISODate): boolean {
  findPerson(input, personId);
  if (workingDayValue(input.calendar, d) === NO_DAY) return false;
  return leaveOn(input.leaves, { personId, d, statuses: ['pending'] }) > NO_DAY;
}
