'use client';

import { ArrowUpRightIcon } from 'lucide-react';
import Link from 'next/link';

import { CountUp } from '@/components/count-up';
import { LazyBars } from '@/components/lazy-charts';
import { QueryState } from '@/components/query-state';
import { formatMonthName, PERCENT } from '@/lib/format';

import { OVERVIEW_COPY, OVERVIEW_LINKS } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import { loadBars } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.load;

/** Link to the Timeline in the card's corner (canvas "↗"). */
function OpenTimeline() {
  return (
    <Link
      href={OVERVIEW_LINKS.timeline}
      aria-label={COPY.openTimeline}
      className="grid size-11 place-items-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring app:size-8"
    >
      <ArrowUpRightIcon className="size-4" aria-hidden />
    </Link>
  );
}

/** "Team load": the month's average utilisation and one bar per person (hover pops their figure). */
export function TeamLoadCard({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={(view) => view.teamLoad.people.length === 0}
      empty={
        <PanelCard title={COPY.title} index={index} className={className}>
          <p className="text-sm text-muted-foreground">{COPY.empty}</p>
        </PanelCard>
      }
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => (
        <PanelCard title={COPY.title} aside={<OpenTimeline />} index={index} className={className}>
          <div className="flex items-end gap-2">
            <CountUp
              value={Math.round(view.teamLoad.utilisation * PERCENT)}
              suffix="%"
              className="text-4xl font-light tracking-tight"
            />
            <span className="pb-1 text-xs text-muted-foreground">
              {COPY.average}
              <br />
              {formatMonthName(view.teamLoad.month)}
            </span>
          </div>
          <LazyBars items={loadBars(view)} />
        </PanelCard>
      )}
    </QueryState>
  );
}
