'use server';

import { findFirstTeam } from '@/db/load-input';
import { stateMappings, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { DEFAULT_STATE_MAP } from '@/lib/domain';
import { type ActionResult, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import { type CreateFirstTeamInput, createFirstTeamSchema } from '../schema/onboarding-schema';

export interface CreateFirstTeamResult {
  id: string;
  created: boolean;
}

/**
 * Creates the organisation's first team (live-mode onboarding) and seeds default Azure DevOps state
 * mappings when none exist yet. Idempotent: returns `{ id, created: false }` if a team already exists.
 */
export async function createFirstTeam(
  input: CreateFirstTeamInput,
): Promise<ActionResult<CreateFirstTeamResult>> {
  return runAction(createFirstTeamSchema, input, async ({ db, orgId, log }, values) =>
    db.transaction(async (tx) => {
      const existing = await findFirstTeam(tx, orgId);
      if (existing) return { id: existing.id, created: false };

      const org = scoped(orgId, tx);
      const [createdRow] = await org.insert(teams, [
        {
          name: values.name,
          timezone: values.timezone,
          workingWeekdays: values.workingWeekdays,
          hoursPerDay: values.hoursPerDay,
          skills: values.skills,
        },
      ]);
      if (!createdRow) throw notFound('Team');

      const existingMappings = await org.select(stateMappings);
      if (existingMappings.length === 0) {
        await org.insert(
          stateMappings,
          Object.entries(DEFAULT_STATE_MAP).map(([rawState, category]) => ({ rawState, category })),
        );
      }

      log.info('onboarding.team.created', { teamId: createdRow.id });
      return { id: createdRow.id, created: true };
    }),
  );
}
