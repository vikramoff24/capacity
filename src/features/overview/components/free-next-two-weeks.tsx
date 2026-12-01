'use client';

import { CountUp } from '@/components/count-up';
import { QueryState } from '@/components/query-state';
import { DEFAULT_LOCALE, formatDayRange } from '@/lib/format';

import { OVERVIEW_COPY } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import type { OverviewView } from '../types/overview-view';
import { initials } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.free;
const DAYS_FORMAT = new Intl.NumberFormat(DEFAULT_LOCALE, { maximumFractionDigits: 1 });

const freePeople = (view: OverviewView) => view.freeNextTwoWeeks.people.filter((p) => p.free > 0);

/** "Free next 2 weeks": total free person-days, then who has them, most free first. */
export function FreeNextTwoWeeks({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={(view) => freePeople(view).length === 0}
      empty={
        <PanelCard title={COPY.title} index={index} className={className}>
          <p className="text-sm text-muted-foreground">{COPY.empty}</p>
        </PanelCard>
      }
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => {
        const people = freePeople(view);
        const total = people.reduce((sum, p) => sum + p.free, 0);
        const year = Number(view.today.slice(0, 4));
        return (
          <PanelCard
            title={COPY.title}
            aside={formatDayRange(view.freeNextTwoWeeks, year)}
            index={index}
            className={className}
          >
            <p className="text-4xl font-light tracking-tight">
              <CountUp value={total} decimals={1} />
              <span className="text-sm text-muted-foreground">&nbsp;{COPY.unit}</span>
            </p>
            <ul className="flex flex-col gap-2">
              {people.map((p) => (
                <li key={p.personId} className="flex items-center gap-3 text-sm">
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium"
                  >
                    {initials(p.name)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="font-medium tabular-nums">{COPY.days(DAYS_FORMAT.format(p.free))}</span>
                </li>
              ))}
            </ul>
          </PanelCard>
        );
      }}
    </QueryState>
  );
}
