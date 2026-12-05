'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';

import { PlusIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useQueryStates } from 'nuqs';

import { FilterChips } from '@/components/filter-chips';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '@/hooks/use-media-query';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { HEALTH_FILTERS, workItemsSearchParams } from '../constants/work-items-search-params';
import { WORK_ITEMS_TABS } from '../constants/work-items-tabs';
import { useWorkItems } from '../hooks/use-work-items';
import type { WorkItemsView } from '../types/work-items-view';
import {
  filterByDateRange,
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
const AddWorkItemDialog = dynamic(() => import('./add-work-item-dialog'));
const DATE_INPUT =
  'min-h-11 rounded-pill border border-border bg-card px-3.5 text-sm shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring';

type Params = ReturnType<typeof useWorkItemsParams>;

function useWorkItemsParams() {
  const [params, setParams] = useQueryStates(workItemsSearchParams, { history: 'push' });
  return {
    ...params,
    pickTab: (tab: (typeof WORK_ITEMS_TABS)[number]) =>
      void setParams({
        tab: tab === 'scheduled' ? null : tab,
        health: null,
        from: null,
        to: null,
        item: null,
      }),
    pickHealth: (health: (typeof HEALTH_FILTERS)[number]) =>
      void setParams({ health: health === 'all' ? null : health }, { history: 'replace' }),
    setFrom: (from: string) => void setParams({ from: from || null }, { history: 'replace' }),
    setTo: (to: string) => void setParams({ to: to || null }, { history: 'replace' }),
    clearDates: () => void setParams({ from: null, to: null }, { history: 'replace' }),
    openItem: (item: string | null) => void setParams({ item }),
  };
}

function DateRangeFilterBar({ params }: { params: Params }) {
  const hasRange = params.from !== null || params.to !== null;
  return (
    <div
      role="group"
      aria-label={WORK_ITEMS_COPY.dateFilter.label}
      className="flex flex-wrap items-center gap-2"
    >
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>{WORK_ITEMS_COPY.dateFilter.from}</span>
        <input
          type="date"
          value={params.from ?? ''}
          onChange={(e) => params.setFrom(e.target.value)}
          className={DATE_INPUT}
        />
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>{WORK_ITEMS_COPY.dateFilter.to}</span>
        <input
          type="date"
          value={params.to ?? ''}
          onChange={(e) => params.setTo(e.target.value)}
          className={DATE_INPUT}
        />
      </label>
      {hasRange && (
        <button
          type="button"
          onClick={params.clearDates}
          className="min-h-11 rounded-pill border border-border bg-card px-3.5 text-xs text-muted-foreground shadow-card outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {WORK_ITEMS_COPY.dateFilter.clear}
        </button>
      )}
    </div>
  );
}

function TabLoadingSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{WORK_ITEMS_COPY.loading}</span>
      <Skeleton className="h-96 w-full rounded-card bg-muted" />
    </div>
  );
}

function emptyText(view: WorkItemsView, params: Params): string {
  if (view.items.length === 0) return WORK_ITEMS_COPY.empty[view.tab];
  return params.from || params.to ? WORK_ITEMS_COPY.noMatchInRange : WORK_ITEMS_COPY.noMatch;
}

function Body({ view, params }: { view: WorkItemsView; params: Params }) {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  const currentYear = Number(view.today.slice(0, 4));
  const rows =
    view.tab === 'scheduled'
      ? filterItems(view.items, params.health, { from: params.from, to: params.to })
      : view.items;
  const picked = findItem(view.items, params.item);
  const shown = picked ?? rows[0];
  const panel = { currentYear, syncedMinutesAgo: view.syncedMinutesAgo };
  if (rows.length === 0) {
    return (
      <p role="status" className="rounded-card bg-card p-card text-sm text-muted-foreground shadow-card">
        {emptyText(view, params)}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-gap min-[1100px]:flex-row min-[1100px]:items-start">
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
          className="w-full rounded-card bg-card p-card shadow-card max-app:hidden min-[1100px]:w-85 min-[1100px]:shrink-0"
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

function useRestoreFocus(open: boolean, buttonRef: RefObject<HTMLButtonElement | null>) {
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      buttonRef.current?.focus();
    }
  }, [buttonRef, open]);
}

function WorkItemsHeader({
  view,
  params,
  addButtonRef,
  onAdd,
}: {
  view: WorkItemsView | undefined;
  params: Params;
  addButtonRef: RefObject<HTMLButtonElement | null>;
  onAdd: () => void;
}) {
  const tabChips = WORK_ITEMS_TABS.map((value) => ({
    value,
    label: WORK_ITEMS_COPY.tabs[value],
    count: view?.counts[value],
  }));
  return (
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
        <Button ref={addButtonRef} type="button" className="min-h-11 rounded-pill px-4" onClick={onAdd}>
          <PlusIcon className="size-4" aria-hidden />
          {WORK_ITEMS_COPY.addWorkItem}
        </Button>
        <SyncNowButton isConnected={view?.isConnected ?? false} />
        <FilterChips
          label={WORK_ITEMS_COPY.tabsLabel}
          chips={tabChips}
          value={params.tab}
          onChange={params.pickTab}
          className="[&>button]:min-h-11"
        />
      </div>
    </div>
  );
}

/**
 * Work items (canvas "Work items"): Scheduled / Backlog tabs, health and date-range filters, Add work item,
 * the table (cards on phones) and the selected item's panel (a sheet on phones). Filters live in the URL.
 */
export function WorkItemsScreen() {
  const params = useWorkItemsParams();
  const query = useWorkItems(params.tab);
  const [adding, setAdding] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  useRestoreFocus(adding, addButtonRef);

  const view = query.data;
  const activeView = view && view.tab === params.tab ? view : undefined;
  const dated = activeView ? filterByDateRange(activeView.items, { from: params.from, to: params.to }) : null;
  const counts = dated ? healthFilterCounts(dated) : null;
  const healthChips = HEALTH_FILTERS.map((value) => ({
    value,
    label: HEALTH_FILTER_LABEL[value],
    count: counts?.[value],
  }));

  return (
    <div className="flex flex-col gap-4">
      <WorkItemsHeader view={view} params={params} addButtonRef={addButtonRef} onAdd={() => setAdding(true)} />
      {params.tab === 'scheduled' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterChips
            label={WORK_ITEMS_COPY.healthLabel}
            chips={healthChips}
            value={params.health}
            onChange={params.pickHealth}
            className="[&>button]:min-h-11"
          />
          <DateRangeFilterBar params={params} />
        </div>
      )}
      <QueryState
        query={query}
        errorMessage={WORK_ITEMS_COPY.loadError}
        isEmpty={() => false}
        empty={null}
        skeleton={<Skeleton className="h-96 w-full rounded-card bg-muted" />}
      >
        {(data) =>
          query.isPlaceholderData || data.tab !== params.tab ? (
            <TabLoadingSkeleton />
          ) : (
            <Body view={data} params={params} />
          )
        }
      </QueryState>
      {adding && <AddWorkItemDialog open people={view?.people ?? []} onOpenChange={setAdding} />}
    </div>
  );
}
