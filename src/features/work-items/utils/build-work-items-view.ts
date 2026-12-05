import { PERCENT } from '@/engine/constants';
import type { ItemHealth } from '@/engine/health';
import type { LoadGrid } from '@/engine/load';
import type { Period } from '@/engine/period';
import type { EngineInput, WorkItem } from '@/engine/types';
import type { WorkItemsTab } from '@/lib/query-keys';
import { type TeamData, workItemMeta } from '@/lib/team-data';
import { activePeople, gridCovering, healthByItem, healthRange, personName } from '@/lib/team-insights';

import type { WorkItemRow, WorkItemsView } from '../types/work-items-view';
import { nudgeWindow } from './nudge-dates';

/** Scheduled = both dates and end on or after start; anything else is backlog (Review Focus 2). */
export const isScheduled = (w: WorkItem): boolean => w.start !== null && w.end !== null && w.end >= w.start;

const NO_HEALTH: ItemHealth = { health: 'no_dates', reasons: [] };
const NONE = 0;

export interface WorkItemsOptions {
  /** Whole minutes since the team's last successful Azure DevOps sync; `null` (default) when never. */
  syncedMinutesAgo?: number | null;
  /** Whether the team has an Azure DevOps connection (`true` by default for mocks). */
  isConnected?: boolean;
}

function assignees(input: EngineInput, workItemId: string): WorkItemRow['assignees'] {
  return input.allocations
    .filter((a) => a.workItemId === workItemId)
    .map((a) => ({
      allocationId: a.id,
      personId: a.personId,
      name: personName(input, a.personId),
      pinnedPct: a.pinnedPct,
      start: a.start,
      end: a.end,
    }));
}

/** The item's share of each assignee's available day, averaged over the days it is counted. */
function dailyLoadPct(grid: LoadGrid, workItemId: string): number | null {
  const shares: number[] = [];
  for (const row of grid.values()) {
    for (const cell of row.values()) {
      const load = cell.items.find((i) => i.workItemId === workItemId)?.load;
      if (load !== undefined && cell.available > NONE) shares.push(load / cell.available);
    }
  }
  if (shares.length === NONE) return null;
  return Math.round((shares.reduce((sum, s) => sum + s, NONE) / shares.length) * PERCENT);
}

interface RowContext {
  item: WorkItem;
  health: ItemHealth;
  grid: LoadGrid;
}

function row(data: TeamData, { item, health, grid }: RowContext): WorkItemRow {
  const meta = workItemMeta(data, item.id);
  const isReadOnly = meta.source === 'azure_devops';
  const { start, end } = item;
  const window = isScheduled(item) && start !== null && end !== null ? { start, end } : null;
  return {
    id: item.id,
    externalId: meta.externalId,
    title: item.title,
    source: meta.source,
    url: meta.url,
    type: meta.type,
    rawState: meta.rawState,
    stateCategory: item.stateCategory,
    start,
    end,
    remainingDays: item.remainingDays,
    estimateDays: item.estimateDays,
    notes: meta.notes,
    parentTitle: meta.parentTitle,
    isMissingFromLastImport: meta.isMissingFromLastImport,
    isReadOnly,
    assignees: assignees(data.input, item.id),
    ...health,
    nudge: window && !isReadOnly ? nudgeWindow(data.input.calendar, window) : null,
    dailyLoadPct: window ? dailyLoadPct(grid, item.id) : null,
  };
}

/** From the earliest scheduled start to the latest end, so every scheduled item's days are in the grid. */
function scheduledRange(items: WorkItem[], today: string): Period {
  return items.reduce<Period>(
    (range, w) => ({
      from: w.start !== null && w.start < range.from ? w.start : range.from,
      to: w.end !== null && w.end > range.to ? w.end : range.to,
    }),
    { from: today, to: today },
  );
}

/** The Work items screen (canvas "Work items"): the Scheduled or Backlog tab with health per item. */
export function buildWorkItemsView(
  data: TeamData,
  tab: WorkItemsTab,
  options: WorkItemsOptions = {},
): WorkItemsView {
  const { input } = data;
  const scheduled = input.workItems.filter(isScheduled);
  const grid = gridCovering(input, [healthRange(input), scheduledRange(scheduled, input.today)]);
  const health = healthByItem(input, grid);
  const healthOf = (w: WorkItem) => health.get(w.id) ?? NO_HEALTH;
  const shown = tab === 'scheduled' ? scheduled : input.workItems.filter((w) => !isScheduled(w));
  const countHealth = (h: ItemHealth['health']) =>
    input.workItems.filter((w) => healthOf(w).health === h).length;
  return {
    today: input.today,
    team: { id: data.team.id, name: data.team.name },
    tab,
    counts: { scheduled: scheduled.length, backlog: input.workItems.length - scheduled.length },
    healthCounts: {
      overdue: countHealth('overdue'),
      at_risk: countHealth('at_risk'),
      on_track: countHealth('on_track'),
      no_dates: countHealth('no_dates'),
    },
    items: shown.map((item) => row(data, { item, health: healthOf(item), grid })),
    people: activePeople(input).map((p) => ({ id: p.id, name: p.name })),
    syncedMinutesAgo: options.syncedMinutesAgo ?? null,
    isConnected: options.isConnected ?? true,
  };
}
