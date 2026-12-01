import { workingDayValue } from './calendar';
import { DAY_DECIMALS, FULL_DAY, HALF_DAY, NO_DAY, PERCENT } from './constants';
import type { EngineInput, ISODate, Leave, Person, TeamCalendar } from './types';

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

/** What the per-person functions need: the calendar, the person and (at least) their leave. */
export interface PersonContext {
  calendar: TeamCalendar;
  person: Person;
  leaves: Leave[];
}

/** `availableOn` for a person already looked up; lets callers pre-filter `leaves` to that person. */
export function personAvailableOn({ calendar, person, leaves }: PersonContext, d: ISODate): number {
  const capacity = (workingDayValue(calendar, d) * person.capacityPct) / PERCENT;
  const leave = leaveOn(leaves, { personId: person.id, d, statuses: ['approved'] });
  return roundDays(Math.max(NO_DAY, capacity - leave));
}

/** `tentativeOn` for a person already looked up. */
export function personTentativeOn({ calendar, person, leaves }: PersonContext, d: ISODate): boolean {
  if (workingDayValue(calendar, d) === NO_DAY) return false;
  return leaveOn(leaves, { personId: person.id, d, statuses: ['pending'] }) > NO_DAY;
}

/**
 * Days a person can work on `d`: working-day value × capacity − approved leave, floored at 0
 * and rounded to `DAY_DECIMALS`. Pending and rejected leave are not subtracted. The `active`
 * flag is not checked; callers decide whom to include.
 */
export function availableOn(input: EngineInput, personId: string, d: ISODate): number {
  const person = findPerson(input, personId);
  return personAvailableOn({ calendar: input.calendar, person, leaves: input.leaves }, d);
}

/** True when the person has pending leave on a working day (shown as tentative, not subtracted). */
export function tentativeOn(input: EngineInput, personId: string, d: ISODate): boolean {
  const person = findPerson(input, personId);
  return personTentativeOn({ calendar: input.calendar, person, leaves: input.leaves }, d);
}
