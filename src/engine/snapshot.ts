import { z } from 'zod';

import { roundDays } from './availability';
import { eachDay } from './calendar';
import { type LoadGrid, loadGrid } from './load';
import {
  type DayFigure,
  liveDay,
  type Period,
  type PersonSummary,
  summariseDays,
  type TeamSummary,
  teamSummary,
} from './period';
import type { EngineInput, ISODate, Person } from './types';

/** The per-item breakdown stored in `daily_snapshots.items`; parse with this whenever it is read back. */
export const snapshotItemsSchema = z.array(z.object({ workItemId: z.string(), load: z.number() }));
export type SnapshotItems = z.infer<typeof snapshotItemsSchema>;

/** One person-day as stored each night (spec §6 "History"). All figures in days. */
export interface SnapshotDay {
  personId: string;
  date: ISODate;
  available: number;
  load: number;
  /** Approved leave, capped at what the person would have worked that day, so working = available + leave. */
  leave: number;
  overloaded: boolean;
}

export interface SnapshotRow extends SnapshotDay {
  items: SnapshotItems;
}

/**
 * The rows the nightly job stores for `date`: one per active person, from a one-day `loadGrid`.
 * The day is computed as it looked live on that day (`today = date`), so effort rates apply to it
 * whatever `input.today` is.
 */
export function snapshotRows(input: EngineInput, date: ISODate): SnapshotRow[] {
  const asOf: EngineInput = { ...input, today: date };
  const grid = loadGrid(asOf, date, date);
  return input.people
    .filter((p) => p.active)
    .flatMap((person) => {
      const cell = grid.get(person.id)?.get(date);
      if (!cell) return [];
      const { working } = liveDay(asOf, person, { d: date, cell });
      return [
        {
          personId: person.id,
          date,
          available: cell.available,
          load: cell.load,
          leave: roundDays(Math.min(cell.leave, working)),
          overloaded: cell.overloaded,
          items: cell.items.map((i) => ({ workItemId: i.workItemId, load: i.load })),
        },
      ];
    });
}

const key = (personId: string, d: ISODate) => `${personId}|${d}`;

function storedFigure(s: SnapshotDay): DayFigure {
  return {
    working: roundDays(s.available + s.leave),
    cell: { available: s.available, leave: s.leave, load: s.load, overloaded: s.overloaded },
  };
}

interface MergeCtx {
  input: EngineInput;
  grid: LoadGrid;
  stored: Map<string, SnapshotDay>;
  days: ISODate[];
}

/** A person's day figures: the snapshot where one is stored, else the live cell (active people only). */
function personDays({ input, grid, stored, days }: MergeCtx, person: Person): DayFigure[] {
  return days.flatMap((d) => {
    const snapshot = stored.get(key(person.id, d));
    if (snapshot) return [storedFigure(snapshot)];
    const cell = person.active ? grid.get(person.id)?.get(d) : undefined;
    return cell ? [liveDay(input, person, { d, cell })] : [];
  });
}

/**
 * Period figures where days before `input.today` come from `snapshots` and today and later are live
 * (spec §6 "History"). A past day with no snapshot falls back to the live figure. People are the
 * active ones plus anyone with a snapshot in the range (someone who has since left keeps their past).
 * Snapshots for people not in `input`, or for today or later, are ignored. Same shape as `periodSummary`.
 */
export function mergePeriod(
  input: EngineInput,
  { from, to }: Period,
  snapshots: SnapshotDay[],
): { people: PersonSummary[]; team: TeamSummary } {
  const past = snapshots.filter((s) => s.date >= from && s.date <= to && s.date < input.today);
  const stored = new Map(past.map((s) => [key(s.personId, s.date), s]));
  const snapshotted = new Set(past.map((s) => s.personId));
  const ctx: MergeCtx = { input, grid: loadGrid(input, from, to), stored, days: eachDay(from, to) };
  const people = input.people
    .filter((p) => p.active || snapshotted.has(p.id))
    .map((person) => summariseDays(person.id, personDays(ctx, person)));
  return { people, team: teamSummary(people) };
}
