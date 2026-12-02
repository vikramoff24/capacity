'use client';

import { QueryState } from '@/components/query-state';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { REPORTS_COPY } from '../constants/reports-copy';
import { useReport } from '../hooks/use-report';
import { useReportPeriod } from '../hooks/use-report-period';
import { ExportButtons } from './export-buttons';
import { ManagerSummary } from './manager-summary';
import { PeriodPicker } from './period-picker';
import { PersonStackedBars } from './person-stacked-bars';
import { ReportTiles } from './report-tiles';
import { ReportsSkeleton } from './reports-skeleton';
import { TrendCard } from './trend-card';

const COPY = REPORTS_COPY;

/**
 * The Reports screen (canvas "Reports" and "Reports — mobile"): the period (in the URL), export, tiles,
 * bars by person, the manager summary and the trend. `today` comes from the server (it honours `APP_TODAY`).
 */
export function ReportsScreen({ today }: { today: string }) {
  const { period, choose, setRange } = useReportPeriod(today);
  const query = useReport(period.from, period.to);
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-col gap-4">
      <section
        className={cn('flex flex-wrap items-end justify-between gap-3', !reduced && 'animate-card-in')}
      >
        <div>
          <h1 className="text-[26px] font-normal tracking-tight app:text-[34px]">{COPY.title}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{period.label}</p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <PeriodPicker period={period} onChoose={choose} onRange={setRange} />
          <ExportButtons from={period.from} to={period.to} />
        </div>
      </section>
      <QueryState
        query={query}
        errorMessage={COPY.loadError}
        isEmpty={(view) => view.totals.people === 0}
        empty={<p className="rounded-card bg-card p-card text-sm shadow-card">{COPY.empty}</p>}
        skeleton={<ReportsSkeleton />}
      >
        {(view) => (
          <div className="flex flex-col gap-gap">
            <ReportTiles view={view} />
            <div className="flex flex-col items-start gap-gap app:flex-row">
              <div className="w-full min-w-0 flex-1">
                <PersonStackedBars view={view} index={1} />
              </div>
              <aside className="flex w-full flex-col gap-gap app:w-85 app:flex-none">
                <ManagerSummary view={view} periodName={period.name} index={2} />
                <div className="max-app:hidden print:hidden">
                  <TrendCard utilisation={view.totals.utilisation} label={period.short} index={3} />
                </div>
              </aside>
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
