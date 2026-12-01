import { leaveParamsSchema, leaveViewSchema } from '@/features/leave';
import { loadLeaveView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/leave[?team=&month=]`: the Leave view model for a month. */
export const GET = viewRoute({ params: leaveParamsSchema, schema: leaveViewSchema, load: loadLeaveView });
