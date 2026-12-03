'use client';

import { cva } from 'class-variance-authority';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/format';

import { DAY_STAGGER_MS, TIMELINE_COPY } from '../constants/timeline-copy';
import type { TimelineDay } from '../types/timeline-view';
import { dayChip, dayStatus, monthCells } from '../utils/timeline-display';
import { DayChip, LegendSwatch } from './day-chip';

const cellVariants = cva(
  'flex min-h-12 w-full min-w-0 flex-col justify-between gap-1 overflow-hidden rounded-control p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring app:min-h-14',
  {
    variants: {
      working: { true: 'bg-background', false: 'bg-background/50 text-muted-foreground' },
      // `outline-solid`: the base `outline-none` sets the style to none, which hid the outline (QA-13).
      today: { true: 'outline-2 -outline-offset-2 outline-solid outline-foreground', false: '' },
      picked: { true: 'bg-muted ring-2 ring-foreground', false: '' },
    },
  },
);

interface MonthGridProps {
  /** Names the grid ("November 2026"). */
  label: string;
  days: TimelineDay[];
  currentYear: number;
  pickedDay: string | null;
  onPick: (isoDate: string | null) => void;
}

function DayCell({
  day,
  index,
  ...props
}: { day: TimelineDay; index: number } & Omit<MonthGridProps, 'label' | 'days'>) {
  const reduced = useReducedMotion();
  const chip = dayChip(day);
  const picked = props.pickedDay === day.date;
  const name = `${formatDay(day.date, props.currentYear)}: ${dayStatus(day)}`;
  return (
    <button
      type="button"
      aria-pressed={picked}
      title={day.holiday ? `${formatDay(day.date, props.currentYear)} · ${day.holiday}` : undefined}
      onClick={() => props.onPick(picked ? null : day.date)}
      className={cn(
        cellVariants({ working: day.kind !== 'weekend', today: day.isToday, picked }),
        !reduced && 'animate-card-in motion-reduce:animate-none',
      )}
      style={{ '--delay': `${index * DAY_STAGGER_MS}ms` }}
    >
      {/* The name lives in one hidden span (no aria-label), so the visible text never mismatches it. */}
      <span className="sr-only">{name}</span>
      <time aria-hidden="true" dateTime={day.date} className="text-xs text-muted-foreground">
        {Number(day.date.slice(-2))}
      </time>
      {chip && <DayChip chip={chip} />}
    </button>
  );
}

/**
 * The month grid (canvas "Timeline"): Monday to Sunday, one cell per day with its chip, today outlined.
 * Each day is a button that picks the day (`?day=`), so its tasks show in the panel.
 */
export function MonthGrid({ label, days, ...props }: MonthGridProps) {
  const cells = monthCells(days);
  return (
    // Phones: the grid takes most of the card's side padding so each day is at least 44 × 44 at 390px (QA-10).
    <div className="flex flex-col gap-1.5 max-app:-mx-3.5">
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-xs text-muted-foreground app:gap-1.5">
        {TIMELINE_COPY.weekdays.map((d, i) => (
          <span key={d}>
            <span className="max-app:hidden">{d}</span>
            <span className="app:hidden">{TIMELINE_COPY.weekdaysShort[i]}</span>
          </span>
        ))}
      </div>
      <ol aria-label={label} className="grid grid-cols-7 gap-1 app:gap-1.5">
        {cells.map((cell, index) =>
          cell.day ? (
            <li key={cell.key} className="min-w-0">
              <DayCell day={cell.day} index={index} {...props} />
            </li>
          ) : (
            <li key={cell.key} aria-hidden="true" />
          ),
        )}
      </ol>
      <ul className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <LegendSwatch tone="assigned" /> {TIMELINE_COPY.legend.assigned}
        </li>
        <li className="flex items-center gap-1.5">
          <LegendSwatch tone="over" /> {TIMELINE_COPY.legend.over}
        </li>
        <li className="flex items-center gap-1.5">
          <LegendSwatch tone="leave" /> {TIMELINE_COPY.legend.leave}
        </li>
        <li className="flex items-center gap-1.5">
          <LegendSwatch tone="free" /> {TIMELINE_COPY.legend.free}
        </li>
        <li className="max-app:hidden">{TIMELINE_COPY.legend.today}</li>
      </ul>
    </div>
  );
}
