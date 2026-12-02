'use client';

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';

import { QueryState } from '@/components/query-state';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDays } from '@/lib/format';

import { LEAVE_COPY } from '../constants/leave-copy';
import { useLeave } from '../hooks/use-leave';
import { monthTitle, shiftMonth } from '../utils/leave-display';
import { LazyAddLeave, LazyHolidaysCard, LazyLeaveStrip } from './lazy-leave-parts';
import { LeaveRegister } from './leave-register';
import { LeaveSkeleton } from './leave-skeleton';

const COPY = LEAVE_COPY;
const NAV_BUTTON =
  'grid size-11 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';

function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center rounded-pill border border-border text-xs">
      <button
        type="button"
        aria-label={COPY.monthNav.previous}
        className={NAV_BUTTON}
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeftIcon aria-hidden className="size-4" />
      </button>
      <span aria-live="polite" className="px-1">
        {monthTitle(month)}
      </span>
      <button
        type="button"
        aria-label={COPY.monthNav.next}
        className={NAV_BUTTON}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRightIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/**
 * The Leave screen (canvas "Leave" and "Leave — mobile"): the month (in the URL, `?month=2026-11`), who's
 * away, the register and holidays, and Add leave.
 */
export function LeaveScreen() {
  const [month, setMonth] = useQueryState('month', parseAsString);
  const query = useLeave(month);
  const reduced = useReducedMotion();
  const shown = month ?? query.data?.month ?? null;

  return (
    <div className="flex flex-col gap-4">
      <section
        className={cn('flex flex-wrap items-end justify-between gap-3', !reduced && 'animate-card-in')}
      >
        <div>
          <h1 className="text-[26px] font-normal tracking-tight app:text-[34px]">
            <span className="app:hidden">{COPY.phoneTitle}</span>
            <span className="max-app:hidden">{COPY.title}</span>
          </h1>
          {query.data && (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {COPY.subtitle(
                monthTitle(query.data.month),
                formatDays(query.data.leaveDays).replace(/ days?$/, ''),
                query.data.holidays.length,
              )}
            </p>
          )}
        </div>
        {shown && <MonthNav month={shown} onChange={(next) => void setMonth(next)} />}
      </section>
      <QueryState
        query={query}
        errorMessage={COPY.loadError}
        isEmpty={() => false}
        empty={null}
        skeleton={<LeaveSkeleton />}
      >
        {(view) => (
          <div className="flex flex-col items-start gap-gap app:flex-row">
            <div className="flex w-full min-w-0 flex-1 flex-col gap-gap">
              <LazyLeaveStrip view={view} index={0} />
              <div className="grid w-full gap-gap app:grid-cols-[2fr_1fr]">
                <LeaveRegister view={view} index={1} />
                <LazyHolidaysCard view={view} index={2} />
              </div>
            </div>
            <LazyAddLeave view={view} />
          </div>
        )}
      </QueryState>
    </div>
  );
}
