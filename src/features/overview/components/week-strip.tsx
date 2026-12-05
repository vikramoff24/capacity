'use client';

import { cva } from 'class-variance-authority';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { QueryState } from '@/components/query-state';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDay, formatDayRange } from '@/lib/format';
import { addIsoDays, isoWeekOf } from '@/lib/iso-dates';

import { OVERVIEW_COPY, WEEK_CHIP_STAGGER_MS } from '../constants/overview-copy';
import { useOverview, useOverviewWeek } from '../hooks/use-overview';
import type { OverviewView } from '../types/overview-view';
import { weekColumns, type WeekEvent, weekEvents } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.week;
/** The chips start popping in after the cards have entered (canvas: first chip at 0.5 s). */
const CHIPS_START_MS = 500;
const DAYS_IN_WEEK = 7;
const YEAR_DIGITS = 4;
const NAV_BUTTON =
  'inline-flex min-h-11 items-center gap-1 rounded-pill border border-border px-3.5 text-xs text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';

const dayVariants = cva('mx-auto mt-1 grid size-7 place-items-center rounded-full text-sm', {
  variants: { today: { true: 'bg-foreground text-background', false: 'text-foreground' } },
});

const chipVariants = cva(
  'col-span-(--span) col-start-(--start) mx-1 min-w-0 truncate rounded-control px-2.5 py-1.5 text-xs',
  {
    variants: {
      tone: {
        holiday: 'bg-brand text-brand-foreground',
        leave: 'bg-hero text-hero-foreground',
        pending: 'border border-border bg-card text-card-foreground',
        over: 'bg-over text-brand-foreground',
      },
    },
  },
);

const detailVariants = cva('truncate text-xs', {
  variants: {
    tone: {
      holiday: 'opacity-80',
      leave: 'text-hero-muted',
      pending: 'text-muted-foreground',
      // Full ink: at 80% the dates fail contrast on the orange (4.1:1, WCAG needs 4.5:1).
      over: '',
    },
  },
});

/** One chip on the strip, placed on its columns; chips pop in one after another (motion spec #6). */
function Chip({ event, order }: { event: WeekEvent; order: number }) {
  const reduced = useReducedMotion();
  return (
    <li
      title={`${event.title} · ${event.detail}`}
      className={cn(chipVariants({ tone: event.tone }), !reduced && 'animate-pop-in')}
      style={{
        '--start': event.start,
        '--span': event.span,
        '--delay': `${CHIPS_START_MS + order * WEEK_CHIP_STAGGER_MS}ms`,
      }}
    >
      <span className="block truncate">{event.title}</span>
      <span className={detailVariants({ tone: event.tone })}>{event.detail}</span>
    </li>
  );
}

function Strip({ view }: { view: OverviewView }) {
  const columns = weekColumns(view);
  const events = weekEvents(view);
  const hasAssignedLoad = view.capacityThisWeek.load > 0 || view.week.some((d) => d.load > 0);
  return (
    <>
      <ol
        aria-label={COPY.days}
        className="grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] text-center text-xs text-muted-foreground"
        style={{ '--cols': columns.length }}
      >
        {columns.map((c) => (
          <li key={c.date} aria-current={c.isToday ? 'date' : undefined}>
            {c.weekday}
            <span className={dayVariants({ today: c.isToday })}>{c.day}</span>
          </li>
        ))}
      </ol>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">{hasAssignedLoad ? COPY.noSpecialEvents : COPY.empty}</p>
      ) : (
        <ul
          aria-label={COPY.listLabel}
          className="grid grid-flow-row-dense grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-y-1.5"
          style={{ '--cols': columns.length }}
        >
          {events.map((event, i) => (
            <Chip key={event.id} event={event} order={i} />
          ))}
        </ul>
      )}
    </>
  );
}

/** The week strip (canvas, bottom of the Overview): the working days with holidays, leave and overloads. */
export function WeekStrip({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();
  const { setWeek } = useOverviewWeek();

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={() => false}
      empty={null}
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => {
        const year = Number(view.today.slice(0, YEAR_DIGITS));
        const currentMonday = isoWeekOf(view.today).from;
        const weekStart = view.week[0]?.date ?? currentMonday;
        const prevMonday = addIsoDays(weekStart, -DAYS_IN_WEEK);
        const nextMonday = addIsoDays(weekStart, DAYS_IN_WEEK);
        const prevLabel = formatDay(prevMonday, year);
        const nextLabel = formatDay(nextMonday, year);
        const pick = (target: string) => setWeek(target === currentMonday ? null : target);
        const title = formatDayRange({ from: weekStart, to: view.week.at(-1)?.date ?? view.today }, year);
        return (
          <PanelCard
            title={<span aria-live="polite">{title}</span>}
            leading={
              <button
                type="button"
                aria-label={COPY.previousWeek(prevLabel)}
                onClick={() => pick(prevMonday)}
                className={NAV_BUTTON}
              >
                <ChevronLeftIcon className="size-3.5" aria-hidden />
                {prevLabel}
              </button>
            }
            action={
              <button
                type="button"
                aria-label={COPY.nextWeek(nextLabel)}
                onClick={() => pick(nextMonday)}
                className={NAV_BUTTON}
              >
                {nextLabel}
                <ChevronRightIcon className="size-3.5" aria-hidden />
              </button>
            }
            index={index}
            className={className}
          >
            <Strip view={view} />
          </PanelCard>
        );
      }}
    </QueryState>
  );
}
