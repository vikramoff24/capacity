import type { z } from 'zod';

import type { leaveImpactSchema, leaveParamsSchema, leaveViewSchema } from '../schema/leave-view-schema';

/** What `GET /api/v1/leave?month=` returns (inferred from its zod schema). */
export type LeaveView = z.infer<typeof leaveViewSchema>;
export type LeaveRow = LeaveView['leaves'][number];
export type LeaveParams = z.infer<typeof leaveParamsSchema>;
export type LeaveImpact = z.infer<typeof leaveImpactSchema>;
