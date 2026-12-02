'use client';

import type { ReportsView } from '../types/reports-view';
import type { ReportPeriod } from '../utils/report-display';
import { ManagerSummary } from './manager-summary';
import { PersonStackedBars } from './person-stacked-bars';
import { ReportTiles } from './report-tiles';
import { TrendCard } from './trend-card';

/** The loaded report (canvas "Reports"): tiles, bars by person, the manager summary and the trend. */
export function ReportBody({ view, period }: { view: ReportsView; period: ReportPeriod }) {
  return (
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
  );
}
