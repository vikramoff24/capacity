'use client';

import Link from 'next/link';

import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMonthName } from '@/lib/format';

import { TIMELINE_COPY } from '../constants/timeline-copy';
import { useTimeline } from '../hooks/use-timeline';
import { useTimelineParams } from '../hooks/use-timeline-params';
import type { TimelineView } from '../types/timeline-view';
import { shiftMonth } from '../utils/timeline-display';
import { MonthGrid } from './month-grid';
import { MonthHeader } from './month-header';
import { PersonList } from './person-list';
import { DayCard, PersonPanel } from './person-panel';

const PEOPLE_LINK = '/people';

function EmptyTeam() {
  return (
    <Card className="items-start gap-3 rounded-card border-0 p-card shadow-card">
      <p className="text-sm">{TIMELINE_COPY.emptyTeam}</p>
      <Button asChild className="h-11 rounded-pill px-5">
        <Link href={PEOPLE_LINK}>{TIMELINE_COPY.addPeople}</Link>
      </Button>
    </Card>
  );
}

function TimelineSkeleton() {
  return (
    <div className="flex flex-col gap-gap xl:flex-row">
      <Skeleton className="h-16 rounded-card-mobile bg-muted xl:h-96 xl:w-56 xl:rounded-card" />
      <Skeleton className="h-96 flex-1 rounded-card-mobile bg-muted xl:rounded-card" />
      <Skeleton className="h-64 rounded-card-mobile bg-muted xl:h-96 xl:w-72 xl:rounded-card" />
    </div>
  );
}

/** Phones only (canvas "Timeline — mobile"): the picked day, or today when it is in this month. */
function PhoneDayCard({
  view,
  pickedDay,
  onClose,
}: {
  view: TimelineView;
  pickedDay: string | null;
  onClose: () => void;
}) {
  const shown = pickedDay ?? view.today;
  const day = view.days.find((d) => d.date === shown);
  if (!day) return null;
  return (
    <div className="app:hidden">
      <DayCard
        day={day}
        tasks={view.tasks}
        currentYear={Number(view.today.slice(0, 4))}
        onClose={pickedDay ? onClose : undefined}
      />
    </div>
  );
}

/**
 * Three columns (team, month, person) only from `xl` (1280px): narrower, the month grid squeezed its chips
 * until they clipped (QA-01), so below that the columns stack as in the canvas.
 */
function TimelineBody({ view }: { view: TimelineView }) {
  const params = useTimelineParams();
  const monthLabel = `${formatMonthName(view.month)} ${view.month.slice(0, 4)}`;
  const gridKey = `${view.person?.id ?? ''}-${view.month}`;
  const closeDay = () => params.pickDay(null);
  return (
    <div className="flex flex-col gap-gap xl:flex-row xl:items-stretch">
      <PersonList people={view.people} selectedId={view.person?.id ?? null} onPick={params.pickPerson} />
      <section
        aria-label={monthLabel}
        className="flex min-w-0 flex-1 flex-col gap-4 rounded-card-mobile bg-card p-card shadow-card app:rounded-card"
      >
        <MonthHeader
          figures={view.figures}
          monthLabel={monthLabel}
          month={view.month}
          onPrevious={() => params.pickMonth(shiftMonth(view.month, -1))}
          onNext={() => params.pickMonth(shiftMonth(view.month, 1))}
        />
        <MonthGrid
          key={gridKey}
          label={monthLabel}
          days={view.days}
          currentYear={Number(view.today.slice(0, 4))}
          pickedDay={params.day}
          onPick={params.pickDay}
        />
        <PhoneDayCard view={view} pickedDay={params.day} onClose={closeDay} />
      </section>
      <PersonPanel view={view} pickedDay={params.day} onCloseDay={closeDay} />
    </div>
  );
}

/**
 * The Timeline (canvas "Timeline"): the team list, the selected person's month grid and their panel. The
 * person, month and picked day live in the URL (`?person=aditiya&month=2026-11&day=2026-11-12`).
 */
export function TimelineScreen() {
  const { person, month } = useTimelineParams();
  const query = useTimeline(person, month);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-normal tracking-tight app:text-display">{TIMELINE_COPY.title}</h1>
      <QueryState
        query={query}
        errorMessage={TIMELINE_COPY.loadError}
        isEmpty={(view) => view.person === null}
        empty={<EmptyTeam />}
        skeleton={<TimelineSkeleton />}
      >
        {(view) => <TimelineBody view={view} />}
      </QueryState>
    </div>
  );
}
