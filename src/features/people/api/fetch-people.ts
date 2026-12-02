import { fetchView } from '@/lib/api-client';

import type { PeopleView } from '../types/people-view';

/** `GET /api/v1/people`, parsed with `peopleViewSchema` (loaded on the first client fetch, not with the page). */
export async function fetchPeople(teamId: string): Promise<PeopleView> {
  const { peopleViewSchema } = await import('../schema/people-view-schema');
  return fetchView('people', { params: { team: teamId }, schema: peopleViewSchema });
}
