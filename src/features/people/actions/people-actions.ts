'use server';

import { resolveTeam } from '@/db/load-input';
import { people } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { type ActionResult, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  type CreatePersonInput,
  createPersonSchema,
  type UpdatePersonInput,
  updatePersonSchema,
} from '../schema/person-schema';

/** Adds a person to the team (the organisation's first team unless `teamId` is given). */
export async function createPerson(input: CreatePersonInput): Promise<ActionResult<{ id: string }>> {
  return runAction(createPersonSchema, input, async ({ db, orgId }, { teamId, ...person }) => {
    const team = await resolveTeam(db, orgId, teamId);
    const [row] = await scoped(orgId, db).insert(people, [{ ...person, teamId: team.id }]);
    if (!row) throw notFound('Person');
    return { id: row.id };
  });
}

/** Changes a person's details; `NOT_FOUND` when the person is not in this organisation. */
export async function updatePerson(input: UpdatePersonInput): Promise<ActionResult<{ id: string }>> {
  return runAction(updatePersonSchema, input, async ({ db, orgId }, { id, ...patch }) => {
    const [row] = await scoped(orgId, db).update(people, id, patch);
    if (!row) throw notFound('Person');
    return { id: row.id };
  });
}
