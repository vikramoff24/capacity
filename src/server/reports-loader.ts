import { differenceInCalendarDays } from 'date-fns';

import { readSnapshots } from '@/db/snapshots';
import { parseISODate } from '@/engine/calendar';
import type { Period } from '@/engine/period';
import { buildReportsView, MAX_REPORT_DAYS, type ReportsParams, type ReportsView } from '@/features/reports';
import { monthOf, monthRange } from '@/lib/date-ranges';
import { AppError, MESSAGES } from '@/lib/errors';
import { previousDay } from '@/lib/today';

import { teamData, type ViewContext } from './team-loader';

/** The requested range, this month by default; checked for order and length. */
function reportRange(today: string, { from, to }: ReportsParams): Period {
  const month = monthRange(monthOf(today));
  const range = { from: from ?? month.from, to: to ?? month.to };
  if (range.to < range.from) throw new AppError('END_BEFORE_START', MESSAGES.endBeforeStart);
  if (differenceInCalendarDays(parseISODate(range.to), parseISODate(range.from)) >= MAX_REPORT_DAYS) {
    throw new AppError('INVALID_INPUT', 'Choose a range of at most a year.');
  }
  return range;
}

/** Reports: days before today from the nightly snapshots, today and later live (spec §6 "History"). */
export async function loadReportsView(ctx: ViewContext, params: ReportsParams): Promise<ReportsView> {
  const data = await teamData(ctx, params);
  const range = reportRange(data.input.today, params);
  const yesterday = previousDay(data.input.today);
  const snapshots = await readSnapshots(ctx.db, ctx.orgId, {
    personIds: data.input.people.map((p) => p.id),
    range: { from: range.from, to: range.to < yesterday ? range.to : yesterday },
  });
  return buildReportsView(data, { range, snapshots });
}
