'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { isIsoCalendarDate } from '@/lib/iso-dates';

import { OVERVIEW_COPY, OVERVIEW_LINKS } from '../constants/overview-copy';
import { OverviewWeekProvider, useOverview } from '../hooks/use-overview';
import { AwayThisWeek } from './away-this-week';
import { CapacityWeekCard } from './capacity-week-card';
import { FreeNextTwoWeeks } from './free-next-two-weeks';
import { Greeting } from './greeting';
import { KpiStrip } from './kpi-strip';
import { NeedsAttentionCard } from './needs-attention-card';
import { OverviewSkeleton } from './overview-skeleton';
import { TeamLoadCard } from './team-load-card';
import { WeekStrip } from './week-strip';

/* Canvas "Overview": the 4-column bento from `xl` (1280px); two columns between the `app` breakpoint and
   `xl`, where four left Needs attention under 200px wide (QA-02); on phones (canvas "Overview — mobile") one
   column (`grid-cols-1`, so a wide card can never widen the page, QA-03) with only the KPIs, Needs
   attention and Team load, in that order. */
const PHONE_HIDDEN = 'max-app:hidden';

function EmptyTeam() {
  return (
    <Card className="items-start gap-3 rounded-card border-0 p-card shadow-card">
      <p className="text-sm">{OVERVIEW_COPY.emptyTeam}</p>
      <Button asChild className="h-11 rounded-pill px-5">
        <Link href={OVERVIEW_LINKS.people}>{OVERVIEW_COPY.addPeople}</Link>
      </Button>
    </Card>
  );
}

const parseWeek = (raw: string | null): string | null => (raw && isIsoCalendarDate(raw) ? raw : null);

/**
 * Keeps `?week=YYYY-MM-DD` in the URL without pulling `nuqs` into Overview's first-load JS budget.
 */
function useWeekParam(initialWeek: string | null) {
  const [week, setWeekState] = useState<string | null>(initialWeek);

  useEffect(() => {
    const sync = () => setWeekState(parseWeek(new URLSearchParams(window.location.search).get('week')));
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const setWeek = useCallback((next: string | null) => {
    setWeekState(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('week', next);
    else url.searchParams.delete('week');
    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  return [week, setWeek] as const;
}

/**
 * The Overview screen. It shows one skeleton, one error ("Couldn’t load the overview." + Retry) or the
 * empty team; once the view has loaded, each panel reads it again through `useOverview()` (cached).
 */
export function OverviewScreen({
  userName,
  initialWeek = null,
}: {
  userName: string | null;
  initialWeek?: string | null;
}) {
  const [week, setWeek] = useWeekParam(initialWeek);
  const weekContext = useMemo(() => ({ week, setWeek }), [week, setWeek]);
  const query = useOverview(week);

  return (
    <OverviewWeekProvider value={weekContext}>
      <div className="flex flex-col gap-5">
        <section className="flex flex-wrap items-end justify-between gap-6">
          <Greeting name={userName} />
          {query.isSuccess && <KpiStrip />}
        </section>
        <QueryState
          query={query}
          errorMessage={OVERVIEW_COPY.loadError}
          isEmpty={(view) => view.kpis.teamSize === 0}
          empty={<EmptyTeam />}
          skeleton={<OverviewSkeleton cardsOnly />}
        >
          {() => (
            <div className="grid grid-cols-1 gap-gap app:grid-cols-2 xl:grid-cols-4">
              <FreeNextTwoWeeks index={0} className={PHONE_HIDDEN} />
              <TeamLoadCard index={1} />
              <CapacityWeekCard index={2} className={PHONE_HIDDEN} />
              <NeedsAttentionCard index={3} className="max-app:order-first app:row-span-2" />
              <AwayThisWeek index={4} className={PHONE_HIDDEN} />
              <WeekStrip index={5} className={cn(PHONE_HIDDEN, 'app:col-span-2')} />
            </div>
          )}
        </QueryState>
      </div>
    </OverviewWeekProvider>
  );
}
