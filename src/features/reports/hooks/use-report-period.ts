'use client';

import { useQueryStates } from 'nuqs';

import { type ReportPeriod, reportPeriod, type ReportPeriodId } from '../utils/report-display';
import { reportUrlParsers } from '../utils/report-url';

/** The report's period from the URL, and setters that write it back (this month by default). */
export function useReportPeriod(today: string) {
  const [params, setParams] = useQueryStates(reportUrlParsers);
  const period: ReportPeriod = reportPeriod(params.period, { today, from: params.from, to: params.to });
  const choose = (id: ReportPeriodId) =>
    void setParams(
      id === 'custom'
        ? { period: id, from: period.from, to: period.to }
        : { period: id, from: null, to: null },
    );
  const setRange = (range: { from: string; to: string }) => void setParams({ period: 'custom', ...range });
  return { period, choose, setRange };
}
