'use client';

import { useState } from 'react';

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
import type { PeopleView } from '../types/people-view';
import { FILTER_LABEL, filterCounts, filterPeople } from '../utils/people-display';
import { PeopleCards, PeopleTable } from './people-table';

const AddPersonDialog = dynamic(() => import('./add-person-dialog'));

function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <label className="flex h-11 items-center gap-2 rounded-pill border border-border bg-card px-3.5 shadow-card focus-within:ring-2 focus-within:ring-ring max-app:w-full app:h-10">
      <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">{PEOPLE_COPY.searchLabel}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={PEOPLE_COPY.searchPlaceholder}
        className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground app:w-48"
      />
    </label>
  );
}

function PeopleList({ view, filter, q }: { view: PeopleView; filter: PeopleFilter; q: string }) {
  const rows = filterPeople(view.people, { filter, q });
  if (rows.length === 0) {
    return (
      <p
        role="status"
        className="rounded-card bg-card p-card text-center text-sm text-muted-foreground shadow-card"
      >
        {PEOPLE_COPY.noMatch}
      </p>
    );
  }
  return (
    <>
      <PeopleTable rows={rows} />
      <PeopleCards rows={rows} />
    </>
  );
}

function EmptyTeam({ onAdd }: { onAdd: () => void }) {
  return (
    <Card className="items-start gap-3 rounded-card border-0 p-card shadow-card">
      <p className="text-sm">{PEOPLE_COPY.emptyTeam}</p>
      <Button type="button" className="h-11 rounded-pill px-5" onClick={onAdd}>
        {PEOPLE_COPY.addPerson}
      </Button>
    </Card>
  );
}

/**
 * People (canvas "People"): search, filter chips (All, Busy, On leave, Overloaded, Free) and the team table
 * (cards on phones), plus Add person. The filter and search live in the URL (`?filter=on-leave&q=`).
 */
export function PeopleScreen() {
  const query = usePeople();
  const [{ filter, q }, setParams] = useQueryStates(peopleSearchParams);
  const [adding, setAdding] = useState(false);
  const counts = query.data ? filterCounts(query.data.people) : null;
  const chips = PEOPLE_FILTERS.map((value) => ({
    value,
    label: FILTER_LABEL[value],
    count: counts?.[value],
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-normal tracking-tight app:text-display">{PEOPLE_COPY.title}</h1>
        <div className="flex flex-wrap gap-2 max-app:w-full">
          <SearchBox value={q} onChange={(next) => void setParams({ q: next || null })} />
          <Button
            type="button"
            className="h-11 rounded-pill px-4 max-app:w-full app:h-10"
            onClick={() => setAdding(true)}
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
        isEmpty={(view) => view.counts.all === 0}
        empty={<EmptyTeam onAdd={() => setAdding(true)} />}
        skeleton={<Skeleton className="h-96 w-full rounded-card bg-muted" />}
      >
        {(view) => <PeopleList view={view} filter={filter} q={q} />}
      </QueryState>
      {adding && <AddPersonDialog open={adding} onOpenChange={setAdding} />}
    </div>
  );
}
