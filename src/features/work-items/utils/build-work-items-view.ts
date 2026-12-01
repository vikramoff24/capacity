import type { ItemHealth } from '@/engine/health';
import type { EngineInput, WorkItem } from '@/engine/types';
import type { WorkItemsTab } from '@/lib/query-keys';
import { type TeamData, workItemMeta } from '@/lib/team-data';
import { activePeople, healthByItem, personName } from '@/lib/team-insights';

import type { WorkItemRow, WorkItemsView } from '../types/work-items-view';

/** Scheduled = both dates and end on or after start; anything else is backlog (Review Focus 2). */
export const isScheduled = (w: WorkItem): boolean => w.start !== null && w.end !== null && w.end >= w.start;

const NO_HEALTH: ItemHealth = { health: 'no_dates', reasons: [] };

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

function row(data: TeamData, { item, health }: { item: WorkItem; health: ItemHealth }): WorkItemRow {
  const meta = workItemMeta(data, item.id);
  return {
    id: item.id,
    externalId: meta.externalId,
    title: item.title,
    source: meta.source,
    url: meta.url,
    type: meta.type,
    rawState: meta.rawState,
    stateCategory: item.stateCategory,
    start: item.start,
    end: item.end,
    remainingDays: item.remainingDays,
    estimateDays: item.estimateDays,
    notes: meta.notes,
    parentTitle: meta.parentTitle,
    isMissingFromLastImport: meta.isMissingFromLastImport,
    isReadOnly: meta.source === 'azure_devops',
    assignees: assignees(data.input, item.id),
    ...health,
  };
}

/** The Work items screen (canvas "Work items"): the Scheduled or Backlog tab with health per item. */
export function buildWorkItemsView(data: TeamData, tab: WorkItemsTab): WorkItemsView {
  const { input } = data;
  const health = healthByItem(input);
  const healthOf = (w: WorkItem) => health.get(w.id) ?? NO_HEALTH;
  const scheduled = input.workItems.filter(isScheduled);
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
    items: shown.map((item) => row(data, { item, health: healthOf(item) })),
    people: activePeople(input).map((p) => ({ id: p.id, name: p.name })),
  };
}
