import { leaveOn } from '@/engine/availability';
import { type ItemHealth, itemHealth } from '@/engine/health';
import { type LoadGrid, loadGrid } from '@/engine/load';
import type { Period } from '@/engine/period';
import type { EngineInput, ISODate, Person } from '@/engine/types';

/**
 * Small read-only questions several view builders ask of an `EngineInput`. Pure: no React, no database.
 */

const NONE = 0;

export const activePeople = (input: EngineInput): Person[] => input.people.filter((p) => p.active);

export const personName = (input: EngineInput, personId: string): string =>
  input.people.find((p) => p.id === personId)?.name ?? '';

/** True when the person has approved leave on `d`. */
export const isOnLeave = (input: EngineInput, personId: string, d: ISODate): boolean =>
  leaveOn(input.leaves, { personId, d, statuses: ['approved'] }) > NONE;

/** The latest end date among dated items, or `today` when there is none later. */
function lastEnd(input: EngineInput): ISODate {
  return input.workItems.reduce((max, w) => (w.end !== null && w.end > max ? w.end : max), input.today);
}

/** The range a grid must cover for `healthByItem`: today to the last end date (or `today`). */
export const healthRange = (input: EngineInput): Period => ({ from: input.today, to: lastEnd(input) });

/**
 * Health of every work item, computed with one shared load grid. Pass `grid` when you already have one
 * covering `healthRange(input)`; otherwise it is built.
 */
export function healthByItem(input: EngineInput, grid?: LoadGrid): Map<string, ItemHealth> {
  const range = healthRange(input);
  const shared = grid ?? loadGrid(input, range.from, range.to);
  return new Map(input.workItems.map((w) => [w.id, itemHealth(input, w.id, shared)]));
}

/** One grid covering every range given (from the earliest start to the latest end). */
export function gridCovering(input: EngineInput, ranges: Period[]): LoadGrid {
  const from = ranges.reduce((min, r) => (r.from < min ? r.from : min), input.today);
  const to = ranges.reduce((max, r) => (r.to > max ? r.to : max), input.today);
  return loadGrid(input, from, to);
}

/** Ids of people with at least one overloaded day in `period` in `grid`. */
export function overloadedPeople(grid: LoadGrid, period: Period): Set<string> {
  const ids = new Set<string>();
  for (const [personId, row] of grid) {
    for (const [d, cell] of row) {
      if (d >= period.from && d <= period.to && cell.overloaded) ids.add(personId);
    }
  }
  return ids;
}

/** The people allocated to a work item, in allocation order. */
export const assigneesOf = (input: EngineInput, workItemId: string): string[] =>
  input.allocations.filter((a) => a.workItemId === workItemId).map((a) => a.personId);

/** A URL-friendly handle for a person: "Aditiya" → "aditiya", "Vishok Kumar" → "vishok-kumar". */
export const personSlug = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The person whose id or slug is `handle` (the URL's `?person=` accepts either). */
export const findPerson = (input: EngineInput, handle: string): Person | undefined =>
  input.people.find((p) => p.id === handle) ?? input.people.find((p) => personSlug(p.name) === handle);

/** Initials for an avatar: first letters of the first two words ("Aditiya" → "AD" is the canvas style). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const [first = '', second] = words;
  const letters = second === undefined ? first.slice(0, 2) : `${first.charAt(0)}${second.charAt(0)}`;
  return letters.toUpperCase();
}
