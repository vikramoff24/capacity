'use client';

import dynamic from 'next/dynamic';
import { useQueryStates } from 'nuqs';

import { FilterChips } from '@/components/filter-chips';
import { QueryState } from '@/components/query-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '@/hooks/use-media-query';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { HEALTH_FILTERS, workItemsSearchParams } from '../constants/work-items-search-params';
import { WORK_ITEMS_TABS } from '../constants/work-items-tabs';
import { useWorkItems } from '../hooks/use-work-items';
import type { WorkItemsView } from '../types/work-items-view';
import {
  filterItems,
  findItem,
  HEALTH_FILTER_LABEL,
  healthFilterCounts,
  syncedText,
} from '../utils/work-items-display';
import { SyncNowButton } from './sync-now-button';
import { WorkItemPanel } from './work-item-panel';
import { WorkItemCards, WorkItemTable } from './work-item-table';

const WorkItemSheet = dynamic(() => import('./work-item-sheet'));

type Params = ReturnType<typeof useWorkItemsParams>;

function useWorkItemsParams() {
  const [params, setParams] = useQueryStates(workItemsSearchParams, { history: 'push' });
  return {
    ...params,
    pickTab: (tab: (typeof WORK_ITEMS_TABS)[number]) =>
      void setParams({ tab: tab === 'scheduled' ? null : tab, health: null, item: null }),
    pickHealth: (health: (typeof HEALTH_FILTERS)[number]) =>
      void setParams({ health: health === 'all' ? null : health }, { history: 'replace' }),
    openItem: (item: string | null) => void setParams({ item }),
  };
}

function Body({ view, params }: { view: WorkItemsView; params: Params }) {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  const currentYear = Number(view.today.slice(0, 4));
  const rows = view.tab === 'scheduled' ? filterItems(view.items, params.health) : view.items;
  const picked = findItem(view.items, params.item);
  const shown = picked ?? rows[0];
  const panel = { currentYear, syncedMinutesAgo: view.syncedMinutesAgo };
  if (rows.length === 0) {
    return (
      <p role="status" className="rounded-card bg-card p-card text-sm text-muted-foreground shadow-card">
        {view.items.length === 0 ? WORK_ITEMS_COPY.empty[view.tab] : WORK_ITEMS_COPY.noMatch}
      </p>
    );
  }
  return (
    <div className="flex gap-gap max-app:flex-col app:items-start">
      <WorkItemTable
        rows={rows}
        selectedId={shown?.id ?? null}
        currentYear={currentYear}
        onOpen={params.openItem}
      />
      <WorkItemCards rows={rows} currentYear={currentYear} onOpen={params.openItem} />
      {shown && (
        <aside
          aria-label={WORK_ITEMS_COPY.panel.label}
          className="w-85 shrink-0 rounded-card bg-card p-card shadow-card max-app:hidden"
        >
          <WorkItemPanel key={shown.id} row={shown} {...panel} />
        </aside>
      )}
      {picked && !isDesktop && (
        <WorkItemSheet row={picked} {...panel} onClose={() => params.openItem(null)} />
      )}
    </div>
  );
}

/**
 * Work items (canvas "Work items"): Scheduled / Backlog tabs, health chips, the table (cards on phones) and the
 * selected item's panel (a sheet on phones). Tab, health filter and item live in the URL
 * (`?tab=scheduled&health=overdue&item=98324`).
 */
export function WorkItemsScreen() {
  const params = useWorkItemsParams();
  const query = useWorkItems(params.tab);
  const view = query.data;
  const counts = view ? healthFilterCounts(view.items) : null;
  const tabChips = WORK_ITEMS_TABS.map((value) => ({
    value,
    label: WORK_ITEMS_COPY.tabs[value],
    count: view?.counts[value],
  }));
  const healthChips = HEALTH_FILTERS.map((value) => ({
    value,
    label: HEALTH_FILTER_LABEL[value],
    count: counts?.[value],
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-normal tracking-tight app:text-display">
            <span className="app:hidden">{WORK_ITEMS_COPY.phoneTitle}</span>
            <span className="max-app:hidden">{WORK_ITEMS_COPY.title}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {WORK_ITEMS_COPY.subtitle(syncedText(view?.syncedMinutesAgo ?? null))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SyncNowButton />
          <FilterChips
            label={WORK_ITEMS_COPY.tabsLabel}
            chips={tabChips}
            value={params.tab}
            onChange={params.pickTab}
          />
        </div>
      </div>
      {params.tab === 'scheduled' && (
        <FilterChips
          label={WORK_ITEMS_COPY.healthLabel}
          chips={healthChips}
          value={params.health}
          onChange={params.pickHealth}
        />
      )}
      <QueryState
        query={query}
        errorMessage={WORK_ITEMS_COPY.loadError}
        isEmpty={() => false}
        empty={null}
        skeleton={<Skeleton className="h-96 w-full rounded-card bg-muted" />}
      >
        {(data) => <Body view={data} params={params} />}
      </QueryState>
    </div>
  );
}
