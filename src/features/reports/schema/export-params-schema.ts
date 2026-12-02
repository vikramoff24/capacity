import { z } from 'zod';

import { reportsParamsSchema } from './reports-view-schema';

/** The formats Reports exports on the server; PDF comes from the browser's print stylesheet. */
export const EXPORT_FORMATS = ['xlsx', 'csv'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** `GET /api/v1/reports/export?format=xlsx&from=&to=`: the report's range and the file format. */
export const exportParamsSchema = reportsParamsSchema.extend({ format: z.enum(EXPORT_FORMATS) });
