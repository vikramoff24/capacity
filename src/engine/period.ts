import { roundDays } from './availability';
import { eachDay, workingDayValue } from './calendar';
import { NO_DAY, PERCENT } from './constants';
import { type DayCell, type LoadGrid, loadGrid } from './load';
import type { EngineInput, ISODate, Person } from './types';

/**
 * One active person's figures over a date range (spec §6 "Period figures"), all in days and
 * rounded to `DAY_DECIMALS`. Every figure is a sum of that person's `loadGrid` cells.
 */
export interface PersonSummary {
  personId: string;
  /** Σ working-day value × capacityPct / 100: what the person would work with no leave. */
  working: number;
  /**
   * Σ approved leave, each day capped at that day's `working` value, so a part-timer's full day
   * off removes only what they would have worked and `working − leave = available` always holds.
   */
  leave: number;
  /** Σ cell.available. */
  available: number;
  /** Σ cell.load. */
  load: number;
  /** Σ max(0, available − load) per day; an overloaded day adds 0 rather than eating other days' free time. */
  free: number;
  /** Number of days with load > available. */
  overloadDays: number;
  /** load / available, 0 when nothing is available (never NaN or Infinity). Not rounded. */
  utilisation: number;
}

/** The team row: each figure is the sum of the people rows; `utilisation` is team load / team available. */
export interface TeamSummary extends Omit<PersonSummary, 'personId'> {
  /** Number of active people. */
  people: number;
}

type Totals = Omit<PersonSummary, 'personId' | 'utilisation'>;

const ZERO: Totals = { working: 0, leave: 0, available: 0, load: 0, free: 0, overloadDays: 0 };

function utilisation(load: number, available: number): number {
  return available > NO_DAY ? load / available : NO_DAY;
}

export interface DayAt {
  d: ISODate;
  cell: DayCell;
}

interface PersonCells {
  person: Person;
  cells: DayAt[];
}

/** Each person's cells for `days` from `grid`, skipping any the grid lacks. */
function collect(grid: LoadGrid, people: Person[], days: ISODate[]): PersonCells[] {
  return people.map((person) => {
    const row = grid.get(person.id);
    const cells = days.flatMap((d) => {
      const cell = row?.get(d);
      return cell ? [{ d, cell }] : [];
    });
    return { person, cells };
  });
}

/** True when every person has a cell for every day. */
function complete(rows: PersonCells[], days: ISODate[]): boolean {
  return rows.every((r) => r.cells.length === days.length);
}

/** One person-day: what they would have worked with no leave, and that day's cell. */
export interface DayFigure {
  working: number;
  cell: Pick<DayCell, 'available' | 'leave' | 'load' | 'overloaded'>;
}

function addDay(t: Totals, { working, cell }: DayFigure): Totals {
  return {
    working: t.working + working,
    leave: t.leave + Math.min(cell.leave, working),
    available: t.available + cell.available,
    load: t.load + cell.load,
    free: t.free + Math.max(NO_DAY, cell.available - cell.load),
    overloadDays: t.overloadDays + (cell.overloaded ? 1 : 0),
  };
}

function rounded(t: Totals): Totals {
  return {
    working: roundDays(t.working),
    leave: roundDays(t.leave),
    available: roundDays(t.available),
    load: roundDays(t.load),
    free: roundDays(t.free),
    overloadDays: t.overloadDays,
  };
}

/** One person's summary from their day figures (spec §6 "Period figures"). */
export function summariseDays(personId: string, days: DayFigure[]): PersonSummary {
  const r = rounded(days.reduce(addDay, ZERO));
  return { personId, ...r, utilisation: utilisation(r.load, r.available) };
}

/** A person's figure for one grid cell: working = working-day value × capacity. */
export function liveDay(input: EngineInput, person: Person, { d, cell }: DayAt): DayFigure {
  return { working: (workingDayValue(input.calendar, d) * person.capacityPct) / PERCENT, cell };
}

function personSummary(input: EngineInput, { person, cells }: PersonCells): PersonSummary {
  return summariseDays(
    person.id,
    cells.map((c) => liveDay(input, person, c)),
  );
}

/** The team row from the people rows: every figure is their sum. */
export function teamSummary(people: PersonSummary[]): TeamSummary {
  const totals = rounded(
    people.reduce<Totals>(
      (t, p) => ({
        working: t.working + p.working,
        leave: t.leave + p.leave,
        available: t.available + p.available,
        load: t.load + p.load,
        free: t.free + p.free,
        overloadDays: t.overloadDays + p.overloadDays,
      }),
      ZERO,
    ),
  );
  return { ...totals, people: people.length, utilisation: utilisation(totals.load, totals.available) };
}

/** An inclusive date range. Passed as one object because the standards allow at most 3 parameters. */
export interface Period {
  from: ISODate;
  to: ISODate;
}

/**
 * Period figures for every active person from `from` to `to` inclusive, plus the team row
 * (spec §6). Built from `loadGrid` cells: pass `grid` to reuse one that already covers the range
 * for the active people; otherwise a grid for the range is built. Inactive people are left out.
 */
export function periodSummary(
  input: EngineInput,
  { from, to }: Period,
  grid?: LoadGrid,
): { people: PersonSummary[]; team: TeamSummary } {
  const active = input.people.filter((p) => p.active);
  const days = eachDay(from, to);
  const reused = grid ? collect(grid, active, days) : null;
  const cells = reused && complete(reused, days) ? reused : collect(loadGrid(input, from, to), active, days);
  const people = cells.map((row) => personSummary(input, row));
  return { people, team: teamSummary(people) };
}

/** Free days (Σ max(0, available − load) per day) for one person over a range; 0 if unknown or inactive. */
export function freeDays(input: EngineInput, personId: string, period: Period): number {
  const person = input.people.find((p) => p.id === personId && p.active);
  if (!person) return NO_DAY;
  const grid = loadGrid(input, period.from, period.to);
  const cells = collect(grid, [person], eachDay(period.from, period.to));
  return cells.reduce((sum, row) => sum + personSummary(input, row).free, NO_DAY);
}
