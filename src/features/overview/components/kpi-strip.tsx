'use client';

import { cva } from 'class-variance-authority';

import { CountUp } from '@/components/count-up';
import { QueryState } from '@/components/query-state';
import { Skeleton } from '@/components/ui/skeleton';
import { PERCENT } from '@/lib/format';

import { OVERVIEW_COPY } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import type { OverviewView } from '../types/overview-view';

const COPY = OVERVIEW_COPY.kpi;

/** Desktop shows "Need attention"; the phone layout shows "Utilised" in its place (canvas mobile). */
const kpiVariants = cva('flex flex-col gap-1', {
  variants: { only: { all: '', desktop: 'max-app:hidden', phone: 'app:hidden' } },
  defaultVariants: { only: 'all' },
});

interface Kpi {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  only?: 'desktop' | 'phone';
}

const kpisOf = ({ kpis, teamLoad }: OverviewView): Kpi[] => [
  { id: 'team', label: COPY.teamSize, value: kpis.teamSize },
  { id: 'leave', label: COPY.onLeaveToday, value: kpis.onLeaveToday },
  { id: 'over', label: COPY.overloaded, value: kpis.overloadedThisWeek },
  { id: 'attention', label: COPY.needAttention, value: kpis.needAttention, only: 'desktop' },
  {
    id: 'utilised',
    label: COPY.utilised,
    value: Math.round(teamLoad.utilisation * PERCENT),
    suffix: '%',
    only: 'phone',
  },
];

/** The four big counters beside the greeting (canvas "Overview"); they count up from 0. */
export function KpiStrip() {
  const query = useOverview();

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={() => false}
      empty={null}
      skeleton={<Skeleton className="h-16 w-72 rounded-control bg-muted" />}
    >
      {(view) => (
        <ul
          aria-label={OVERVIEW_COPY.kpiLabel}
          className="grid grid-cols-2 gap-3 max-app:w-full app:flex app:gap-7"
        >
          {kpisOf(view).map((kpi) => (
            <li
              key={kpi.id}
              className={kpiVariants({
                only: kpi.only ?? 'all',
                className: 'max-app:rounded-card-mobile max-app:bg-card max-app:p-4 max-app:shadow-card',
              })}
            >
              <CountUp
                value={kpi.value}
                suffix={kpi.suffix}
                className="text-kpi leading-none font-light tracking-tight max-app:text-4xl"
              />
              <span className="text-xs text-muted-foreground">{kpi.label}</span>
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}
