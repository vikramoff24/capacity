import type { z } from 'zod';

import type { reportsParamsSchema, reportsViewSchema } from '../schema/reports-view-schema';

/** What `GET /api/v1/reports?from=&to=` returns (inferred from its zod schema). */
export type ReportsView = z.infer<typeof reportsViewSchema>;
export type ReportPersonRow = ReportsView['people'][number];
export type ReportsParams = z.infer<typeof reportsParamsSchema>;
