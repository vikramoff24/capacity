import { leaveOn, personAvailableOn, type PersonContext, roundDays } from './availability';
import { eachDay, workingDaysBetween, workingDayValue } from './calendar';
import { FULL_DAY, NEAR_END_WORKING_DAYS, NO_DAY, PERCENT } from './constants';
import {
  allocationWindow,
  availableDaysLeft,
  COUNTED_STATES,
  type DateWindow,
  type LoadGrid,
  loadGrid,
} from './load';
import type { EngineInput, ISODate, WorkItem } from './types';

export type Health = 'overdue' | 'at_risk' | 'on_track' | 'no_dates';

export type RiskReason =
  | 'not_started_near_end'
  | 'leave_in_window'
  | 'overloaded_in_window'
  | 'effort_exceeds_capacity'
  | 'no_available_days';

export interface ItemHealth {
  health: Health;
  /** At-risk reasons, each once, in `REASON_ORDER`; empty unless `health` is `at_risk`. */
  reasons: RiskReason[];
}

/** The order reasons are listed in (most actionable first is the UI's job; this is just stable). */
const REASON_ORDER: readonly RiskReason[] = [
  'not_started_near_end',
  'leave_in_window',
  'overloaded_in_window',
  'effort_exceeds_capacity',
  'no_available_days',
];

/** An allocation of the item to a known person with a valid window, seen from today. */
interface Assignment {
  pc: PersonContext;
  window: DateWindow;
  /** The days still ahead: [max(today, start), end]; empty when the window ended before today. */
  ahead: ISODate[];
  /** Share of the person's day the allocation takes: pinned % as a fraction, else 1. */
  share: number;
}

interface Ctx {
  input: EngineInput;
  item: WorkItem;
  assignments: Assignment[];
  overloaded: (personId: string, d: ISODate) => boolean;
}

function findItem(input: EngineInput, workItemId: string): WorkItem {
  const item = input.workItems.find((w) => w.id === workItemId);
  if (!item) throw new RangeError(`Unknown work item: ${workItemId}`);
  return item;
}

function assignmentsOf(input: EngineInput, item: WorkItem): Assignment[] {
  return input.allocations.flatMap((a) => {
    const person = input.people.find((p) => p.id === a.personId);
    const window = a.workItemId === item.id ? allocationWindow(a, item) : null;
    if (!person || !window) return [];
    const leaves = input.leaves.filter((l) => l.personId === person.id);
    const from = window.start > input.today ? window.start : input.today;
    const share = a.pinnedPct === null ? FULL_DAY : a.pinnedPct / PERCENT;
    return [
      { pc: { calendar: input.calendar, person, leaves }, window, ahead: eachDay(from, window.end), share },
    ];
  });
}

/**
 * The item's due date: its own end when its dates are valid, else the latest end of its
 * allocations' windows; `undefined` when nothing has valid dates (backlog).
 */
function deadline(item: WorkItem, assignments: Assignment[]): ISODate | undefined {
  if (item.start !== null && item.end !== null && item.start <= item.end) return item.end;
  return assignments
    .map((a) => a.window.end)
    .sort()
    .at(-1);
}

/**
 * Overloaded lookup: the given grid where it has the day, else a grid computed once from today
 * to the latest assignment end (every day asked for lies in that range).
 */
function overloadLookup(input: EngineInput, assignments: Assignment[], grid?: LoadGrid): Ctx['overloaded'] {
  const to = assignments.reduce((max, a) => (a.window.end > max ? a.window.end : max), input.today);
  let own: LoadGrid | undefined;
  return (personId, d) => {
    const cell =
      grid?.get(personId)?.get(d) ?? (own ??= loadGrid(input, input.today, to)).get(personId)?.get(d);
    return cell?.overloaded === true;
  };
}

/** Working days after today up to and including `end` (half holidays count 0.5). */
function workingDaysLeft(input: EngineInput, end: ISODate): number {
  return workingDaysBetween(input.calendar, input.today, end) - workingDayValue(input.calendar, input.today);
}

function hasLeaveAhead({ pc, ahead }: Assignment): boolean {
  return ahead.some(
    (d) =>
      workingDayValue(pc.calendar, d) > NO_DAY &&
      leaveOn(pc.leaves, { personId: pc.person.id, d, statuses: ['approved', 'pending'] }) > NO_DAY,
  );
}

/**
 * Effort reasons, consistent with the load grid's shared-effort rule: remaining effort
 * (`remainingDays ?? estimateDays`) against the days the assignees can still give it
 * (available days left in their windows, × pinned share where pinned). With no pinned
 * assignee this is the load grid's rate > 1. No day left at all → `no_available_days` only.
 */
function effortReasons({ input, item, assignments }: Ctx): RiskReason[] {
  const effort = item.remainingDays ?? item.estimateDays;
  if (effort === null || effort <= NO_DAY) return [];
  const capacity = roundDays(
    assignments.reduce(
      (sum, a) => sum + a.share * availableDaysLeft((d) => personAvailableOn(a.pc, d), a.window, input.today),
      NO_DAY,
    ),
  );
  if (capacity <= NO_DAY) return ['no_available_days'];
  return effort > capacity ? ['effort_exceeds_capacity'] : [];
}

function riskReasons(ctx: Ctx, end: ISODate): RiskReason[] {
  const { input, item, assignments, overloaded } = ctx;
  const found = new Set<RiskReason>(effortReasons(ctx));
  if (item.stateCategory === 'not_started' && workingDaysLeft(input, end) <= NEAR_END_WORKING_DAYS) {
    found.add('not_started_near_end');
  }
  if (assignments.some(hasLeaveAhead)) found.add('leave_in_window');
  if (assignments.some((a) => a.ahead.some((d) => overloaded(a.pc.person.id, d)))) {
    found.add('overloaded_in_window');
  }
  return REASON_ORDER.filter((r) => found.has(r));
}

/**
 * On-track status of one work item (spec §6), as of `input.today`:
 * - done or removed → `on_track`, no reasons;
 * - no valid dates on the item or any of its allocations → `no_dates`;
 * - due date before today → `overdue`, no reasons (nothing is left of the window to check);
 * - any risk reason over each assignee's window from max(today, start) to its end → `at_risk`;
 * - else `on_track`.
 * Pass a precomputed `grid` to reuse it; days it lacks are computed. Throws a RangeError for an
 * unknown work item id.
 */
export function itemHealth(input: EngineInput, workItemId: string, grid?: LoadGrid): ItemHealth {
  const item = findItem(input, workItemId);
  if (!COUNTED_STATES.includes(item.stateCategory)) return { health: 'on_track', reasons: [] };
  const assignments = assignmentsOf(input, item);
  const end = deadline(item, assignments);
  if (end === undefined) return { health: 'no_dates', reasons: [] };
  if (end < input.today) return { health: 'overdue', reasons: [] };
  const overloaded = overloadLookup(input, assignments, grid);
  const reasons = riskReasons({ input, item, assignments, overloaded }, end);
  return { health: reasons.length > 0 ? 'at_risk' : 'on_track', reasons };
}
