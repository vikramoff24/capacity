import { peopleParamsSchema, peopleViewSchema } from '@/features/people';
import { loadPeopleView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/people[?team=]`: the People view model. */
export const GET = viewRoute({ params: peopleParamsSchema, schema: peopleViewSchema, load: loadPeopleView });
