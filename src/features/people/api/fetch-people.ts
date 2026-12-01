import { fetchView } from '@/lib/api-client';

import { peopleViewSchema } from '../schema/people-view-schema';
import type { PeopleView } from '../types/people-view';

/** `GET /api/v1/people`, parsed with `peopleViewSchema`. */
export const fetchPeople = (teamId: string): Promise<PeopleView> =>
  fetchView('people', { params: { team: teamId }, schema: peopleViewSchema });
