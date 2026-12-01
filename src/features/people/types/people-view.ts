import type { z } from 'zod';

import type { peopleViewSchema } from '../schema/people-view-schema';

/** What `GET /api/v1/people` returns (inferred from its zod schema). */
export type PeopleView = z.infer<typeof peopleViewSchema>;
export type PersonRow = PeopleView['people'][number];
export type PersonStatus = PersonRow['status'];
