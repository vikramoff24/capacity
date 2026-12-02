import { peopleParamsSchema } from '@/features/people/schema/people-view-schema';
import { buildPeopleView } from '@/features/people/utils/build-people-view';

import { viewHandler } from './view-handler';

/** `GET /api/v1/people`. */
export const peopleHandler = viewHandler({
  path: 'people',
  params: peopleParamsSchema,
  build: (data) => buildPeopleView(data),
});
