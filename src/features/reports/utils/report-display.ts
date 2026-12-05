import { formatDayRange, formatDays, formatMonthName, formatPercent } from '@/lib/format';
import { addIsoDays, isoMonthRange, isoWeekOf } from '@/lib/iso-dates';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { ReportsView } from '../types/reports-view';
import type { PERIOD_IDS } from './report-url';

const COPY = REPORTS_COPY;
const YEAR_DIGITS = 4;
const SPARE_PEOPLE = 2;
const MONTH_ABBREVIATION = 3;
const MONTH_LENGTH = 7;

export type ReportPeriodId = (typeof PERIOD_IDS)[number];

export interface ReportPeriod {
  id: ReportPeriodId;
  from: string;
  to: string;
  /** The subtitle under "Reports". */
  label: string;
  /** How the manager summary names the period: "November", "This week (9–15 Nov)". */
  name: string;
  /** The trend bar's label: "Nov", "Week", "Range". */
  short: string;
}

const monthOf = (d: string): string => d.slice(0, MONTH_LENGTH);
const yearOf = (d: string) => Number(d.slice(0, YEAR_DIGITS));

/** The range a period choice covers on `today`: this week (Mon–Sun), this month, or the URL's custom range. */
export function reportPeriod(
  id: ReportPeriodId,
  { today, from, to }: { today: string; from?: string | null; to?: string | null },
): ReportPeriod {
  const year = yearOf(today);
  if (id === 'week') {
    const week = isoWeekOf(today);
    const range = formatDayRange(week, year);
    return {
      id,
      ...week,
      label: COPY.subtitle.week(`${range} ${year}`),
      name: `${COPY.periods.week} (${range})`,
      short: COPY.short.week,
    };
  }
  if (id === 'custom' && from && to && from <= to) {
    const range = formatDayRange({ from, to }, year);
    return { id, from, to, label: COPY.subtitle.custom(range), name: range, short: COPY.short.custom };
  }
  const month = isoMonthRange(monthOf(today));
  const name = formatMonthName(monthOf(today));
  return {
    id: 'month',
    ...month,
    label: COPY.subtitle.month(`${name} ${year}`, formatDayRange(month, year)),
    name,
    short: name.slice(0, MONTH_ABBREVIATION),
  };
}

/** Consecutive dates as ranges: ["12 Nov", "13 Nov", "20 Nov"] → "12–13 Nov, 20 Nov". */
export function dayRuns(days: readonly string[], year: number): string {
  const runs: { from: string; to: string }[] = [];
  for (const d of [...days].sort()) {
    const last = runs.at(-1);
    if (last && addIsoDays(last.to, 1) === d) last.to = d;
    else runs.push({ from: d, to: d });
  }
  return runs.map((r) => formatDayRange(r, year)).join(', ');
}

/** "a", "a and b", "a, b and c". */
const joinAnd = (parts: string[]): string =>
  parts.length <= 1
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')}${COPY.summary.and}${parts.at(-1) ?? ''}`;

/** Formats a number of days without its unit suffix ("6.5", "16"). */
export const daysNumber = (days: number) => formatDays(days).replace(/ days?$/, '');

/** "Aditiya, 12–13 Nov" for the Overload days tile. */
export function overloadNames(view: ReportsView): string {
  const year = yearOf(view.today);
  return view.insights.overloads.map((o) => `${o.name}, ${dayRuns(o.days, year)}`).join('; ');
}

/** The manager summary (canvas "Summary for your manager"), one sentence per line, ready to paste. */
export function managerSummary(view: ReportsView, periodName: string): string {
  const { totals, insights } = view;
  const year = yearOf(view.today);
  const leaveShare = totals.working > 0 ? totals.leave / totals.working : 0;
  const risks = [
    insights.overdue > 0 ? COPY.summary.overdue(insights.overdue) : null,
    insights.atRiskFromLeave > 0
      ? COPY.summary.atRiskFromLeave(insights.atRiskFromLeave)
      : insights.atRisk > 0
        ? COPY.summary.atRisk(insights.atRisk)
        : null,
    ...insights.overloads.map((o) => COPY.summary.overbooked(o.name, dayRuns(o.days, year))),
  ].filter((part): part is string => part !== null);
  const spare = [...view.people]
    .filter((p) => p.free > 0)
    .sort((a, b) => b.free - a.free)
    .slice(0, SPARE_PEOPLE)
    .map((p) => `${p.name} (${daysNumber(p.free)}d free)`);
  return [
    COPY.summary.team({
      period: periodName,
      people: totals.people,
      working: daysNumber(totals.working),
      leave: daysNumber(totals.leave),
      pct: formatPercent(leaveShare),
    }),
    COPY.summary.utilisation(formatPercent(totals.utilisation)),
    risks.length > 0 ? COPY.summary.risks(joinAnd(risks)) : COPY.summary.noRisks,
    ...(spare.length > 0 ? [COPY.summary.spare(joinAnd(spare))] : []),
  ].join('\n');
}
