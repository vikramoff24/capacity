import type { Period, PersonSummary, TeamSummary } from '@/engine/period';
import { mergePeriod } from '@/engine/snapshot';
import type { EngineInput, ISODate } from '@/engine/types';
import { previousDay } from '@/lib/today';

import type { Database } from './client';
import { readSnapshots } from './snapshots';

/** Which team's data to load, and the `today` the engine should use. */
export interface TeamQuery {
  db: Database;
  orgId: string;
  teamId: string;
  today: ISODate;
}

/**
 * Loads a team's `EngineInput` from the database. Task 10 provides the real one (`loadEngineInput`);
 * until then callers pass it in, so this module does not depend on how the input is built.
 */
export type LoadEngineInput = (query: TeamQuery) => Promise<EngineInput>;

export interface PeriodSourceQuery extends TeamQuery {
  range: Period;
  loadInput: LoadEngineInput;
}

/**
 * Period figures for Reports and trends (spec §6 "History"): days before `today` are summed from the
 * nightly snapshots, today and later are computed live, merged into `periodSummary`'s shape.
 */
export async function periodSource(
  query: PeriodSourceQuery,
): Promise<{ people: PersonSummary[]; team: TeamSummary }> {
  const { db, orgId, range, today, loadInput } = query;
  const input = await loadInput(query);
  const yesterday = previousDay(today);
  const snapshots = await readSnapshots(db, orgId, {
    personIds: input.people.map((p) => p.id),
    range: { from: range.from, to: range.to < yesterday ? range.to : yesterday },
  });
  return mergePeriod({ ...input, today }, range, snapshots);
}
