'use client';

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { CountUp } from '@/components/count-up';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatMonthName, formatPercent, PERCENT } from '@/lib/format';

import { TIMELINE_COPY } from '../constants/timeline-copy';
import type { TimelineView } from '../types/timeline-view';

const LOAD_DECIMALS = 1;
/** "Nov" from "November". */
const SHORT_MONTH_CHARS = 3;

interface MonthHeaderProps {
  figures: TimelineView['figures'];
  /** "November 2026". */
  monthLabel: string;
  /** `YYYY-MM`, for the phone summary line ("55% utilised · Nov"). */
  month: string;
  onPrevious: () => void;
  onNext: () => void;
}

const navButton =
  'grid size-11 place-items-center rounded-pill outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring app:size-9';

/**
 * The top of the month card (canvas): load / available days counting up, the month with ‹ ›, then the
 * utilisation bar (fills over 900 ms, motion spec #11) with the over-capacity and leave day counts.
 */
export function MonthHeader({ figures, monthLabel, month, onPrevious, onNext }: MonthHeaderProps) {
  const reduced = useReducedMotion();
  const fill = Math.min(figures.utilisation, 1) * PERCENT;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p>
          <CountUp
            value={figures.load}
            decimals={LOAD_DECIMALS}
            className="text-3xl font-light tracking-tight"
          />
          <span className="text-sm text-muted-foreground">
            {' '}
            {TIMELINE_COPY.daysOf(String(figures.available))}
          </span>
        </p>
        <div className="flex items-center gap-1 rounded-pill border border-border px-1">
          <button
            type="button"
            aria-label={TIMELINE_COPY.previousMonth}
            onClick={onPrevious}
            className={navButton}
          >
            <ChevronLeftIcon className="size-4" aria-hidden />
          </button>
          <h2 className="px-1 text-sm" aria-live="polite">
            {monthLabel}
          </h2>
          <button type="button" aria-label={TIMELINE_COPY.nextMonth} onClick={onNext} className={navButton}>
            <ChevronRightIcon className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      {/* Phones (canvas "Timeline — mobile"): one summary line over the bar instead of the chips. */}
      <p className="flex flex-wrap justify-between gap-x-3 text-sm app:hidden">
        <span>
          {formatPercent(figures.utilisation)} {TIMELINE_COPY.utilised} ·{' '}
          {formatMonthName(month).slice(0, SHORT_MONTH_CHARS)}
        </span>
        <span className="text-muted-foreground">
          {TIMELINE_COPY.leave(figures.leave)} · {TIMELINE_COPY.over(figures.overloadDays)}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="h-7 min-w-40 flex-1 overflow-hidden rounded-pill bg-muted">
          <div
            className={cn(
              'flex h-full w-(--fill) min-w-12 items-center rounded-pill bg-brand pl-3 text-xs text-brand-foreground',
              !reduced && 'transition-[width] duration-900 ease-brand',
            )}
            style={{ '--fill': `${fill}%` }}
          >
            {formatPercent(figures.utilisation)}
            <span className="sr-only"> {TIMELINE_COPY.utilised}</span>
          </div>
        </div>
        <span className="flex h-7 items-center rounded-pill bg-foreground px-3 text-xs text-background max-app:hidden">
          {TIMELINE_COPY.over(figures.overloadDays)}
        </span>
        <span className="flex h-7 items-center rounded-pill bg-muted px-3 text-xs max-app:hidden">
          {TIMELINE_COPY.leave(figures.leave)}
        </span>
      </div>
    </div>
  );
}
