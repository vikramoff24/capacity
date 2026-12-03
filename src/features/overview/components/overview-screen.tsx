'use client';

import Link from 'next/link';

import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

import { OVERVIEW_COPY, OVERVIEW_LINKS } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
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

/**
 * The Overview screen. It shows one skeleton, one error ("Couldn’t load the overview." + Retry) or the
 * empty team; once the view has loaded, each panel reads it again through `useOverview()` (cached).
 */
export function OverviewScreen({ userName }: { userName: string | null }) {
  const query = useOverview();

  return (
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
  );
}
