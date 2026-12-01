'use server';

import { eq } from 'drizzle-orm';

import { resolveTeam } from '@/db/load-input';
import { stateMappings, teams, userSettings } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { type ActionResult, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  type SetStateMappingInput,
  setStateMappingSchema,
  type SetUserSettingsInput,
  setUserSettingsSchema,
  type UpdateTeamSettingsInput,
  updateTeamSettingsSchema,
} from '../schema/settings-schema';

type Saved = ActionResult<{ id: string }>;

/** Changes the team's working week, hours per day, skills and time zone. */
export async function updateTeamSettings(input: UpdateTeamSettingsInput): Promise<Saved> {
  return runAction(updateTeamSettingsSchema, input, async ({ db, orgId }, { teamId, ...settings }) => {
    const team = await resolveTeam(db, orgId, teamId);
    const [row] = await scoped(orgId, db).update(teams, team.id, settings);
    if (!row) throw notFound('Team');
    return { id: row.id };
  });
}

/** Maps a raw Azure DevOps state to a category for this organisation (insert or change). */
export async function setStateMapping(input: SetStateMappingInput): Promise<Saved> {
  return runAction(setStateMappingSchema, input, async ({ db, orgId }, { rawState, category }) => {
    const org = scoped(orgId, db);
    const [existing] = await org.select(stateMappings, eq(stateMappings.rawState, rawState));
    const [row] = existing
      ? await org.update(stateMappings, existing.id, { category })
      : await org.insert(stateMappings, [{ rawState, category }]);
    if (!row) throw notFound('State mapping');
    return { id: row.id };
  });
}

/** Saves the signed-in user's own settings (Reduce motion). */
export async function setUserSettings(input: SetUserSettingsInput): Promise<Saved> {
  return runAction(setUserSettingsSchema, input, async ({ db, orgId, clerkUserId }, { reduceMotion }) => {
    const org = scoped(orgId, db);
    const [existing] = await org.select(userSettings, eq(userSettings.clerkUserId, clerkUserId));
    const [row] = existing
      ? await org.update(userSettings, existing.id, { isReducedMotion: reduceMotion })
      : await org.insert(userSettings, [{ clerkUserId, isReducedMotion: reduceMotion }]);
    if (!row) throw notFound('Settings');
    return { id: row.id };
  });
}
