'use client';

import dynamic from 'next/dynamic';

import { QueryState } from '@/components/query-state';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { REPORTS_COPY } from '../constants/reports-copy';
import { useReport } from '../hooks/use-report';
import { useReportPeriod } from '../hooks/use-report-period';
import { ExportButtons } from './export-buttons';
import { PeriodPicker } from './period-picker';
import { ReportsSkeleton } from './reports-skeleton';

const COPY = REPORTS_COPY;
/* The report body (tiles, bars, summary with its toasts) loads lazily, out of the first-load JS (engineering
   standards § 5); the server still renders it, so the first paint shows the figures. */
const ReportBody = dynamic(() => import('./report-body').then((mod) => mod.ReportBody), {
  loading: () => <ReportsSkeleton />,
});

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
        {(view) => <ReportBody view={view} period={period} />}
      </QueryState>
    </div>
  );
}
