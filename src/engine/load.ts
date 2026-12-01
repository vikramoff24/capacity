import { leaveOn, personAvailableOn, type PersonContext, roundDays } from './availability';
import { eachDay, workingDayValue } from './calendar';
import { FULL_DAY, NO_DAY, PERCENT } from './constants';
import type { Allocation, EngineInput, ISODate, Person, StateCategory, WorkItem } from './types';

/** One person on one day of the grid. All figures are in days, rounded to `DAY_DECIMALS`. */
export interface DayCell {
  available: number;
  /** Approved leave on that day, counted only on working days (at most the working-day value). */
  leave: number;
  /** Pending leave on a working day: shown, not subtracted. */
  tentative: boolean;
  holiday: string | null;
  load: number;
  /** `load > available`, both rounded. */
  overloaded: boolean;
  /** The allocations counted on that day; empty when the person is not available. */
  items: { workItemId: string; load: number }[];
}

/** personId → day → cell. One row per person in `input.people`, inactive people included. */
export type LoadGrid = Map<string, Map<ISODate, DayCell>>;

export interface DateWindow {
  start: ISODate;
  end: ISODate;
}

/** Only these state categories count toward load. */
export const COUNTED_STATES: readonly StateCategory[] = ['not_started', 'in_progress'];

/**
 * The days an allocation covers: its own start/end where set, else the item's.
 * `null` when either date is missing or the end is before the start (the item goes to the backlog).
 */
export function allocationWindow(a: Allocation, w: WorkItem): DateWindow | null {
  const start = a.start ?? w.start;
  const end = a.end ?? w.end;
  if (start === null || end === null || end < start) return null;
  return { start, end };
}

/** An allocation that counts toward load, with its per-day rule worked out once. */
interface Counted {
  personId: string;
  /** The person's memoised availability. */
  available: (d: ISODate) => number;
  workItemId: string;
  window: DateWindow;
  /** Pinned % as a fraction, or `null`. */
  pinned: number | null;
  /** Remaining effort (`remainingDays ?? estimateDays`) when the load is effort-based, else `null`. */
  effort: number | null;
}

interface Ctx {
  input: EngineInput;
  /** Working-day value and holiday name per day, computed once per day. */
  day: (d: ISODate) => DayInfo;
}

interface DayInfo {
  value: number;
  holiday: string | null;
}

/** Wraps `fn` so each argument is computed once. */
function memo<T>(fn: (d: ISODate) => T): (d: ISODate) => T {
  const cache = new Map<ISODate, T>();
  return (d) => {
    const hit = cache.get(d);
    if (hit !== undefined) return hit;
    const value = fn(d);
    cache.set(d, value);
    return value;
  };
}

/** Sum of `available` over [max(today, start), end]; independent of the grid's range. Shared with health. */
export function availableDaysLeft(
  available: (d: ISODate) => number,
  window: DateWindow,
  today: ISODate,
): number {
  const from = window.start > today ? window.start : today;
  return eachDay(from, window.end).reduce((sum, d) => sum + available(d), 0);
}

/** The allocations that count: known person and item, item not started or in progress, valid window. */
function countedAllocations(
  input: EngineInput,
  availability: Map<string, (d: ISODate) => number>,
): Counted[] {
  const items = new Map(input.workItems.map((w) => [w.id, w]));
  return input.allocations.flatMap((a) => {
    const item = items.get(a.workItemId);
    const available = availability.get(a.personId);
    if (!available || !item || !COUNTED_STATES.includes(item.stateCategory)) return [];
    const window = allocationWindow(a, item);
    if (!window) return [];
    const pinned = a.pinnedPct === null ? null : a.pinnedPct / PERCENT;
    const effort = pinned === null ? (item.remainingDays ?? item.estimateDays) : null;
    return [{ personId: a.personId, available, workItemId: item.id, window, pinned, effort }];
  });
}

/**
 * Effort rate per item, shared by its effort-based allocations (decision 2026-12-01): remaining ÷
 * the sum of every assignee's available days in their window from max(today, start). Each person's
 * daily load is rate × available(d), so the item's load from today to its end adds up to remaining.
 * No available day left → rate 0 (finite); Task 6 flags the item `no_available_days`.
 */
function effortRates(ctx: Ctx, counted: Counted[]): Map<string, number> {
  const days = new Map<string, { effort: number; days: number }>();
  for (const c of counted) {
    if (c.effort === null) continue;
    const left = availableDaysLeft(c.available, c.window, ctx.input.today);
    const prev = days.get(c.workItemId)?.days ?? NO_DAY;
    days.set(c.workItemId, { effort: c.effort, days: prev + left });
  }
  return new Map([...days].map(([id, e]) => [id, e.days > NO_DAY ? e.effort / e.days : NO_DAY]));
}

/** Share of the day's availability an allocation takes on `d`: pinned %, else effort rate from today on, else 100%. */
function dailyShare(c: Counted, d: ISODate, ctx: Ctx & { rates: Map<string, number> }): number {
  if (c.pinned !== null) return c.pinned;
  const rate = ctx.rates.get(c.workItemId);
  if (rate !== undefined && d >= ctx.input.today) return rate;
  return FULL_DAY;
}

interface RowArgs {
  ctx: Ctx & { rates: Map<string, number> };
  person: Person;
  available: (d: ISODate) => number;
  counted: Counted[];
}

function personRow({ ctx, person, available, counted }: RowArgs, days: ISODate[]): Map<ISODate, DayCell> {
  const leaves = ctx.input.leaves.filter((l) => l.personId === person.id);
  return new Map(
    days.map((d) => {
      const avail = available(d);
      const items =
        avail > NO_DAY
          ? counted
              .filter((c) => c.window.start <= d && d <= c.window.end)
              .map((c) => ({ workItemId: c.workItemId, load: roundDays(dailyShare(c, d, ctx) * avail) }))
          : [];
      const load = roundDays(items.reduce((sum, i) => sum + i.load, 0));
      const { value, holiday } = ctx.day(d);
      const cell: DayCell = {
        available: avail,
        leave: Math.min(leaveOn(leaves, { personId: person.id, d, statuses: ['approved'] }), value),
        tentative:
          value > NO_DAY && leaveOn(leaves, { personId: person.id, d, statuses: ['pending'] }) > NO_DAY,
        holiday,
        load,
        overloaded: load > avail,
        items,
      };
      return [d, cell];
    }),
  );
}

/**
 * Per-person, per-day load from `from` to `to` inclusive (spec §6). An allocation counts when its
 * item is not started or in progress and its window is valid, and only on days the person is
 * available. Allocations to unknown people or items are skipped. Every allocation's daily load is
 * a share × the person's available that day (flat 100%, pinned %, or the item's effort rate), and
 * effort rates use the whole remaining window, so a one-day grid gives the same figure as a month.
 */
export function loadGrid(input: EngineInput, from: ISODate, to: ISODate): LoadGrid {
  const day = memo((d): DayInfo => ({
    value: workingDayValue(input.calendar, d),
    holiday: input.calendar.holidays.find((h) => h.date === d)?.name ?? null,
  }));
  const people = input.people.map((person) => {
    const leaves = input.leaves.filter((l) => l.personId === person.id);
    const pc: PersonContext = { calendar: input.calendar, person, leaves };
    return { person, available: memo((d) => personAvailableOn(pc, d)) };
  });
  const availability = new Map(people.map((p) => [p.person.id, p.available]));
  const base: Ctx = { input, day };
  const counted = countedAllocations(input, availability);
  const ctx = { ...base, rates: effortRates(base, counted) };
  const days = eachDay(from, to);
  return new Map(
    people.map(({ person, available }) => {
      const own = counted.filter((c) => c.personId === person.id);
      return [person.id, personRow({ ctx, person, available, counted: own }, days)];
    }),
  );
}
