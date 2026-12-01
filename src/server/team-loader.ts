import type { Database } from '@/db/client';
import { loadTeamData, resolveTeam } from '@/db/load-input';
import type { TeamData } from '@/lib/team-data';
import { getToday } from '@/lib/today';

/** What every view loader needs: the database, the organisation and the signed-in user. */
export interface ViewContext {
  db: Database;
  orgId: string;
  clerkUserId: string;
}

export interface TeamParam {
  team?: string;
}

/** Resolves the team (the organisation's first when none is named) and reads its data for "today". */
export async function teamData({ db, orgId }: ViewContext, { team }: TeamParam): Promise<TeamData> {
  const row = await resolveTeam(db, orgId, team);
  return loadTeamData({ db, orgId, teamId: row.id, today: getToday(row.timezone) });
}
