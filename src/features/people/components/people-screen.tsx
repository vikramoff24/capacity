'use client';

import { useEffect, useRef, useState } from 'react';

import { PlusIcon, SearchIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useQueryStates } from 'nuqs';

import { FilterChips } from '@/components/filter-chips';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import { PEOPLE_COPY } from '../constants/people-copy';
import { PEOPLE_FILTERS, type PeopleFilter, peopleSearchParams } from '../constants/people-search-params';
import { usePeople } from '../hooks/use-people';
import type { PeopleView, PersonRow } from '../types/people-view';
import { FILTER_LABEL, filterCounts, filterPeople } from '../utils/people-display';
import { PeopleCards, PeopleTable } from './people-table';

const PersonDialog = dynamic(() => import('./person-dialog'));

type DialogState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; person: PersonRow };

function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-pill border border-border bg-card px-3.5 shadow-card focus-within:ring-2 focus-within:ring-ring max-app:w-full">
      <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">{PEOPLE_COPY.searchLabel}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={PEOPLE_COPY.searchPlaceholder}
        className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground app:w-48"
      />
    </label>
  );
}

function PeopleList({
  view,
  filter,
  q,
  onEdit,
}: {
  view: PeopleView;
  filter: PeopleFilter;
  q: string;
  onEdit: (person: PersonRow, trigger?: HTMLElement | null) => void;
}) {
  const rows = filterPeople(view.people, { filter, q });
  if (rows.length === 0) {
    return (
      <p
        role="status"
        className="rounded-card bg-card p-card text-center text-sm text-muted-foreground shadow-card"
      >
        {filter === 'inactive' ? PEOPLE_COPY.noMatchInactive : PEOPLE_COPY.noMatch}
      </p>
    );
  }
  return (
    <>
      <PeopleTable rows={rows} onEdit={onEdit} />
      <PeopleCards rows={rows} onEdit={onEdit} />
    </>
  );
}

function EmptyTeam({ onAdd }: { onAdd: (trigger?: HTMLElement | null) => void }) {
  return (
    <Card className="items-start gap-3 rounded-card border-0 p-card shadow-card">
      <p className="text-sm">{PEOPLE_COPY.emptyTeam}</p>
      <Button type="button" className="h-11 rounded-pill px-5" onClick={(e) => onAdd(e.currentTarget)}>
        {PEOPLE_COPY.addPerson}
      </Button>
    </Card>
  );
}

/**
 * People (canvas "People"): search, filter chips (All, Busy, On leave, Overloaded, Free, Inactive) and the
 * team table (cards on phones), plus Add/Edit person. The filter and search live in the URL.
 */
export function PeopleScreen() {
  const query = usePeople();
  const [{ filter, q }, setParams] = useQueryStates(peopleSearchParams);
  const [dialog, setDialog] = useState<DialogState>({ mode: 'closed' });
  /* Focus is restored in useEffect after PersonDialog unmounts and hideOthers removes aria-hidden (QA-11). */
  const opener = useRef<HTMLElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (dialog.mode !== 'closed') {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      const target = opener.current?.isConnected ? opener.current : addButtonRef.current;
      target?.focus();
    }
  }, [dialog.mode]);

  const rememberOpener = (trigger?: HTMLElement | null) => {
    opener.current =
      trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  };
  const openAdd = (trigger?: HTMLElement | null) => {
    rememberOpener(trigger);
    setDialog({ mode: 'add' });
  };
  const openEdit = (person: PersonRow, trigger?: HTMLElement | null) => {
    rememberOpener(trigger);
    setDialog({ mode: 'edit', person });
  };
  const closeDialog = (open: boolean) => {
    if (!open) setDialog({ mode: 'closed' });
  };
  const counts = query.data ? filterCounts(query.data.people) : null;
  const chips = PEOPLE_FILTERS.map((value) => ({
    value,
    label: FILTER_LABEL[value],
    count: counts?.[value],
  }));

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-normal tracking-tight app:text-display">{PEOPLE_COPY.title}</h1>
        <div className="flex flex-wrap gap-2 max-app:w-full">
          <SearchBox value={q} onChange={(next) => void setParams({ q: next || null })} />
          {/* Desktop: beside the search. Phones: the canvas's yellow floating button above the bottom nav (QA-16). */}
          <Button
            ref={addButtonRef}
            type="button"
            className="min-h-11 rounded-pill px-4 max-app:fixed max-app:right-4.5 max-app:bottom-24 max-app:z-20 max-app:h-13 max-app:bg-brand max-app:px-5 max-app:text-brand-foreground max-app:shadow-card max-app:hover:bg-brand/90 app:h-10"
            onClick={(e) => openAdd(e.currentTarget)}
          >
            <PlusIcon className="size-4" aria-hidden />
            {PEOPLE_COPY.addPerson}
          </Button>
        </div>
      </div>
      <FilterChips
        label={PEOPLE_COPY.filterLabel}
        chips={chips}
        value={filter}
        onChange={(next) => void setParams({ filter: next === 'all' ? null : next })}
      />
      <QueryState
        query={query}
        errorMessage={PEOPLE_COPY.loadError}
        isEmpty={(view) => view.people.length === 0}
        empty={<EmptyTeam onAdd={openAdd} />}
        skeleton={<Skeleton className="h-96 w-full rounded-card bg-muted" />}
      >
        {(view) => <PeopleList view={view} filter={filter} q={q} onEdit={openEdit} />}
      </QueryState>
      {dialog.mode !== 'closed' && (
        <PersonDialog
          key={dialog.mode === 'edit' ? dialog.person.id : 'add'}
          open
          person={dialog.mode === 'edit' ? dialog.person : null}
          onOpenChange={closeDialog}
        />
      )}
    </div>
  );
}
