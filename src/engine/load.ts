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
const COUNTED_STATES: readonly StateCategory[] = ['not_started', 'in_progress'];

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
  workItemId: string;
  window: DateWindow;
  /** Fixed daily load from a pinned %, or `null`. */
  pinned: number | null;
  /** Remaining effort ÷ available days left, for days ≥ today; `null` without effort data. */
  effortRate: number | null;
}

interface Ctx {
  input: EngineInput;
  items: Map<string, WorkItem>;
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

/** Sum of `available` over [max(today, start), end]; independent of the grid's range. */
function availableDaysLeft(available: (d: ISODate) => number, window: DateWindow, today: ISODate): number {
  const from = window.start > today ? window.start : today;
  return eachDay(from, window.end).reduce((sum, d) => sum + available(d), 0);
}

function countedAllocation(ctx: Ctx, a: Allocation, available: (d: ISODate) => number): Counted | null {
  const item = ctx.items.get(a.workItemId);
  if (!item || !COUNTED_STATES.includes(item.stateCategory)) return null;
  const window = allocationWindow(a, item);
  if (!window) return null;
  const pinned = a.pinnedPct === null ? null : a.pinnedPct / PERCENT;
  const effort = item.remainingDays ?? item.estimateDays;
  if (pinned !== null || effort === null) return { workItemId: item.id, window, pinned, effortRate: null };
  const daysLeft = availableDaysLeft(available, window, ctx.input.today);
  // No available day left: load 0 (finite); Task 6 flags the item `no_available_days`.
  const effortRate = daysLeft > NO_DAY ? effort / daysLeft : NO_DAY;
  return { workItemId: item.id, window, pinned, effortRate };
}

/** Daily load of one counted allocation on `d` (spec §6): pinned %, else effort from today on, else flat 100%. */
function dailyLoad(c: Counted, d: ISODate, today: ISODate): number {
  if (c.pinned !== null) return c.pinned;
  if (c.effortRate !== null && d >= today) return c.effortRate;
  return FULL_DAY;
}

function personRow(ctx: Ctx, person: Person, days: ISODate[]): Map<ISODate, DayCell> {
  const { input } = ctx;
  const leaves = input.leaves.filter((l) => l.personId === person.id);
  const pc: PersonContext = { calendar: input.calendar, person, leaves };
  const available = memo((d) => personAvailableOn(pc, d));
  const counted = input.allocations
    .filter((a) => a.personId === person.id)
    .map((a) => countedAllocation(ctx, a, available))
    .filter((c) => c !== null);
  return new Map(
    days.map((d) => {
      const avail = available(d);
      const items =
        avail > NO_DAY
          ? counted
              .filter((c) => c.window.start <= d && d <= c.window.end)
              .map((c) => ({ workItemId: c.workItemId, load: roundDays(dailyLoad(c, d, input.today)) }))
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
 * available. Allocations to unknown people or items are skipped. Effort-based loads divide by the
 * available days over the whole remaining window, so a one-day grid gives the same figure as a month.
 */
export function loadGrid(input: EngineInput, from: ISODate, to: ISODate): LoadGrid {
  const day = memo((d): DayInfo => ({
    value: workingDayValue(input.calendar, d),
    holiday: input.calendar.holidays.find((h) => h.date === d)?.name ?? null,
  }));
  const ctx: Ctx = { input, items: new Map(input.workItems.map((w) => [w.id, w])), day };
  const days = eachDay(from, to);
  return new Map(input.people.map((p) => [p.id, personRow(ctx, p, days)]));
}
