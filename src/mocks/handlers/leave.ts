import { leaveParamsSchema } from '@/features/leave/schema/leave-view-schema';
import { buildLeaveView } from '@/features/leave/utils/build-leave-view';

import { viewHandler } from './view-handler';

/** `GET /api/v1/leave[?month=]` (this month by default). */
export const leaveHandler = viewHandler({
  path: 'leave',
  params: leaveParamsSchema,
  build: (data, { month }) => buildLeaveView(data, month),
});
