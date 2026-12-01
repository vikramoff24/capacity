import type { z } from 'zod';

import type { timelineParamsSchema, timelineViewSchema } from '../schema/timeline-view-schema';

/** What `GET /api/v1/timeline` returns (inferred from its zod schema). */
export type TimelineView = z.infer<typeof timelineViewSchema>;
export type TimelineDay = TimelineView['days'][number];
export type TimelineParams = z.infer<typeof timelineParamsSchema>;
