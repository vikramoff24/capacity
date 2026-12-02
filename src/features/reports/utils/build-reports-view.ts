import { eachDay } from '@/engine/calendar';
import { loadGrid } from '@/engine/load';
import type { Period } from '@/engine/period';
import type { SnapshotDay } from '@/engine/snapshot';
import { mergePeriod } from '@/engine/snapshot';
import type { EngineInput } from '@/engine/types';
import type { TeamData } from '@/lib/team-data';
import { activePeople, healthByItem, personName } from '@/lib/team-insights';

import type { ReportsView } from '../types/reports-view';

export interface ReportsQuery {
  range: Period;
  /** Stored nightly figures; days before today use them, so past periods never change (spec §6). */
  snapshots?: SnapshotDay[];
}

/** Each active person's overloaded days in the range: stored for past days, live from today on. */
function overloads(
  input: EngineInput,
  { range, snapshots = [] }: ReportsQuery,
): ReportsView['insights']['overloads'] {
  const grid = loadGrid(input, range.from, range.to);
  const stored = new Map(snapshots.map((s) => [`${s.personId}:${s.date}`, s.overloaded]));
  const isOver = (personId: string, d: string): boolean => {
    const past = d < input.today ? stored.get(`${personId}:${d}`) : undefined;
    return past ?? grid.get(personId)?.get(d)?.overloaded ?? false;
  };
  return activePeople(input).flatMap((p) => {
    const days = eachDay(range.from, range.to).filter((d) => isOver(p.id, d));
    return days.length > 0 ? [{ personId: p.id, name: p.name, days }] : [];
  });
}

function insights(input: EngineInput, query: ReportsQuery): ReportsView['insights'] {
  const health = [...healthByItem(input).values()];
  const atRisk = health.filter((h) => h.health === 'at_risk');
  return {
    overdue: health.filter((h) => h.health === 'overdue').length,
    atRisk: atRisk.length,
    atRiskFromLeave: atRisk.filter((h) => h.reasons.includes('leave_in_window')).length,
    overloads: overloads(input, query),
  };
}

/**
 * The Reports screen (canvas "Reports"): period figures per person and for the team. Days before today come
 * from `snapshots` (the route handler reads them), today and later are live; with no snapshots it is all live.
 */
export function buildReportsView(data: TeamData, query: ReportsQuery): ReportsView {
  const { input } = data;
  const { range, snapshots = [] } = query;
  const summary = mergePeriod(input, range, snapshots);
  return {
    today: input.today,
    from: range.from,
    to: range.to,
    team: { id: data.team.id, name: data.team.name },
    totals: summary.team,
    people: summary.people.map((p) => ({ ...p, name: personName(input, p.personId) })),
    insights: insights(input, query),
  };
}
