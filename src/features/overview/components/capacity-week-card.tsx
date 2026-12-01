'use client';

import { LazyRing } from '@/components/lazy-charts';
import { QueryState } from '@/components/query-state';
import { DEFAULT_LOCALE, formatDayRange } from '@/lib/format';

import { OVERVIEW_COPY } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import { capacityStatus } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.capacity;
const DAYS_FORMAT = new Intl.NumberFormat(DEFAULT_LOCALE, { maximumFractionDigits: 1 });
const days = (n: number) => DAYS_FORMAT.format(n);

/** "Capacity this week": a ring of assigned ÷ available days, then working, leave and free days. */
export function CapacityWeekCard({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={() => false}
      empty={null}
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => {
        const week = view.capacityThisWeek;
        const year = Number(view.today.slice(0, 4));
        const status = capacityStatus(week.utilisation);
        const label = `${status} · ${COPY.days(days(week.load), days(week.available))}`;
        const footer = [
          { id: 'working', text: `${days(week.working)} ${COPY.working}` },
          { id: 'leave', text: `${days(week.leave)} ${COPY.leave}` },
          { id: 'free', text: `${days(week.free)} ${COPY.free}` },
        ];
        return (
          <PanelCard
            title={COPY.title}
            aside={formatDayRange(week, year)}
            index={index}
            className={className}
          >
            <LazyRing
              value={week.utilisation}
              label={label}
              aria-label={`${COPY.aria(days(week.load), days(week.available))} (${status})`}
            />
            <ul className="flex justify-between text-xs text-muted-foreground">
              {footer.map((f) => (
                <li key={f.id}>{f.text}</li>
              ))}
            </ul>
          </PanelCard>
        );
      }}
    </QueryState>
  );
}
