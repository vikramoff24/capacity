import { reportsParamsSchema } from '@/features/reports/schema/reports-view-schema';
import { buildReportsView } from '@/features/reports/utils/build-reports-view';
import { monthOf, monthRange } from '@/lib/date-ranges';
import { AppError, MESSAGES } from '@/lib/errors';

import { viewHandler } from './view-handler';

/** `GET /api/v1/reports[?from=&to=]` (this month by default); no snapshots, so every day is live. */
export const reportsHandler = viewHandler({
  path: 'reports',
  params: reportsParamsSchema,
  build: (data, { from, to }) => {
    const month = monthRange(monthOf(data.input.today));
    const range = { from: from ?? month.from, to: to ?? month.to };
    if (range.to < range.from) throw new AppError('END_BEFORE_START', MESSAGES.endBeforeStart);
    return buildReportsView(data, { range });
  },
});
