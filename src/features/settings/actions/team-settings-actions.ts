'use server';

import { resolveTeam } from '@/db/load-input';
import { teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { type ActionResult, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  canonicalTimeZone,
  type SaveTeamSettingsInput,
  saveTeamSettingsSchema,
} from '../schema/team-settings-schema';

type Saved = ActionResult<{ id: string }>;

/** Changes the team's name, working week, hours per day, skills and canonical time zone. */
export async function saveTeamSettings(input: SaveTeamSettingsInput): Promise<Saved> {
  return runAction(
    saveTeamSettingsSchema,
    input,
    async ({ db, orgId }, { teamId, timezone, ...settings }) => {
      const team = await resolveTeam(db, orgId, teamId);
      const [row] = await scoped(orgId, db).update(teams, team.id, {
        ...settings,
        timezone: canonicalTimeZone(timezone),
      });
      if (!row) throw notFound('Team');
      return { id: row.id };
    },
  );
}
