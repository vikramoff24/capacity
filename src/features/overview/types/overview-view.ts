import type { z } from 'zod';

import type {
  attentionEntrySchema,
  overviewParamsSchema,
  overviewViewSchema,
} from '../schema/overview-view-schema';

/** What `GET /api/v1/overview` returns (inferred from its zod schema). */
export type OverviewView = z.infer<typeof overviewViewSchema>;
export type AttentionEntry = z.infer<typeof attentionEntrySchema>;
export type OverviewParams = z.infer<typeof overviewParamsSchema>;
