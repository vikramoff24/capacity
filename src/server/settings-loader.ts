import { desc, eq } from 'drizzle-orm';

import { resolveTeam, type TeamRow } from '@/db/load-input';
import { holidayCalendars, holidays, people, stateMappings, syncRuns, userSettings } from '@/db/schema';
import { type Scoped, scoped } from '@/db/scoped';
import { buildSettingsView, type SettingsParams, type SettingsView } from '@/features/settings';
import { findConnection, toConnectionView } from '@/integrations/azure-devops/connection-store';
import { getToday } from '@/lib/today';

import type { ViewContext } from './team-loader';

/** "Recent syncs" in Settings shows this many runs. */
export const RECENT_SYNC_RUNS = 5;

async function calendarRows(org: Scoped, team: TeamRow) {
  const calendarId = team.holidayCalendarId;
  if (calendarId === null) return { calendar: null, days: [] };
  const [calendars, days] = await Promise.all([
    org.select(holidayCalendars, eq(holidayCalendars.id, calendarId)),
    org.select(holidays, eq(holidays.calendarId, calendarId)),
  ]);
  return { calendar: calendars[0] ?? null, days };
}

/** The team's Azure DevOps connection as Settings may show it (no token), with its last 5 runs. */
async function connectionOf(org: Scoped, team: TeamRow): Promise<SettingsView['connection']> {
  const row = await findConnection(org, team.id);
  if (!row) return null;
  const runs = await org.selectLatest(syncRuns, {
    where: eq(syncRuns.connectionId, row.id),
    orderBy: desc(syncRuns.startedAt),
    limit: RECENT_SYNC_RUNS,
  });
  const {
    id: _id,
    teamId: _team,
    effortUnit: _unit,
    ...view
  } = toConnectionView(row, getToday(team.timezone));
  return {
    ...view,
    recentRuns: runs.map((r) => ({
      id: r.id,
      startedAt: r.startedAt.toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
      trigger: r.trigger,
      outcome: r.outcome,
      created: r.created,
      updated: r.updated,
      markedMissing: r.markedMissing,
      errorCode: r.errorCode,
    })),
  };
}

/** Settings: the team's settings, holidays, state mappings and connection, and the user's own settings. */
export async function loadSettingsView(ctx: ViewContext, params: SettingsParams): Promise<SettingsView> {
  const team = await resolveTeam(ctx.db, ctx.orgId, params.team);
  const org = scoped(ctx.orgId, ctx.db);
  const [members, mappings, mine, calendar, connection] = await Promise.all([
    org.select(people, eq(people.teamId, team.id)),
    org.select(stateMappings),
    org.select(userSettings, eq(userSettings.clerkUserId, ctx.clerkUserId)),
    calendarRows(org, team),
    connectionOf(org, team),
  ]);
  return buildSettingsView({
    today: getToday(team.timezone),
    team: {
      id: team.id,
      name: team.name,
      timezone: team.timezone,
      workingWeekdays: team.workingWeekdays,
      hoursPerDay: team.hoursPerDay,
      skills: team.skills,
    },
    peopleCount: members.filter((p) => p.isActive).length,
    holidayCalendar: calendar.calendar && { id: calendar.calendar.id, name: calendar.calendar.name },
    holidays: calendar.days.map((h) => ({ date: h.date, name: h.name, half: h.isHalfDay })),
    stateMappings: mappings.map((m) => ({ rawState: m.rawState, category: m.category })),
    reduceMotion: mine[0]?.isReducedMotion ?? false,
    connection,
  });
}
