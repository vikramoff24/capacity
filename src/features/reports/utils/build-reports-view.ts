import type { Period } from '@/engine/period';
import type { SnapshotDay } from '@/engine/snapshot';
import { mergePeriod } from '@/engine/snapshot';
import type { TeamData } from '@/lib/team-data';
import { personName } from '@/lib/team-insights';

import type { ReportsView } from '../types/reports-view';

export interface ReportsQuery {
  range: Period;
  /** Stored nightly figures; days before today use them, so past periods never change (spec §6). */
  snapshots?: SnapshotDay[];
}

/**
 * The Reports screen (canvas "Reports"): period figures per person and for the team. Days before today come
 * from `snapshots` (the route handler reads them), today and later are live; with no snapshots it is all live.
 */
export function buildReportsView(data: TeamData, { range, snapshots = [] }: ReportsQuery): ReportsView {
  const { input } = data;
  const summary = mergePeriod(input, range, snapshots);
  return {
    today: input.today,
    from: range.from,
    to: range.to,
    team: { id: data.team.id, name: data.team.name },
    totals: summary.team,
    people: summary.people.map((p) => ({ ...p, name: personName(input, p.personId) })),
  };
}
