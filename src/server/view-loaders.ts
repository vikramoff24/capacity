import { differenceInCalendarDays } from 'date-fns';
import { eq } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { loadTeamData, resolveTeam, type TeamRow } from '@/db/load-input';
import { holidayCalendars, holidays, people, stateMappings, userSettings } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { readSnapshots } from '@/db/snapshots';
import { parseISODate } from '@/engine/calendar';
import type { Period } from '@/engine/period';
import { buildLeaveView, type LeaveParams, type LeaveView } from '@/features/leave';
import { buildOverviewView, type OverviewParams, type OverviewView } from '@/features/overview';
import { buildPeopleView, type PeopleView } from '@/features/people';
import { buildReportsView, MAX_REPORT_DAYS, type ReportsParams, type ReportsView } from '@/features/reports';
import { buildSettingsView, type SettingsParams, type SettingsView } from '@/features/settings';
import { buildTimelineView, type TimelineParams, type TimelineView } from '@/features/timeline';
import { buildWorkItemsView, type WorkItemsParams, type WorkItemsView } from '@/features/work-items';
import { monthOf, monthRange } from '@/lib/date-ranges';
import { AppError, MESSAGES } from '@/lib/errors';
import type { TeamData } from '@/lib/team-data';
import { getToday, previousDay } from '@/lib/today';

/**
 * One loader per screen: resolve the team, read its data with a fixed number of queries, run the pure view
 * builder. Route handlers call these after `requireOrg()`, and pages can call them to prefetch on the server.
 */
export interface ViewContext {
  db: Database;
  orgId: string;
  clerkUserId: string;
}

interface TeamParam {
  team?: string;
}

async function teamData({ db, orgId }: ViewContext, { team }: TeamParam): Promise<TeamData> {
  const row = await resolveTeam(db, orgId, team);
  return loadTeamData({ db, orgId, teamId: row.id, today: getToday(row.timezone) });
}

export const loadOverviewView = async (ctx: ViewContext, params: OverviewParams): Promise<OverviewView> =>
  buildOverviewView(await teamData(ctx, params));

export const loadTimelineView = async (ctx: ViewContext, params: TimelineParams): Promise<TimelineView> =>
  buildTimelineView(await teamData(ctx, params), { personId: params.person, month: params.month });

export const loadPeopleView = async (ctx: ViewContext, params: TeamParam): Promise<PeopleView> =>
  buildPeopleView(await teamData(ctx, params));

export const loadWorkItemsView = async (ctx: ViewContext, params: WorkItemsParams): Promise<WorkItemsView> =>
  buildWorkItemsView(await teamData(ctx, params), params.tab);

export const loadLeaveView = async (ctx: ViewContext, params: LeaveParams): Promise<LeaveView> => {
  const data = await teamData(ctx, params);
  return buildLeaveView(data, params.month ?? monthOf(data.input.today));
};

/** The requested range, this month by default; checked for order and length. */
function reportRange(today: string, { from, to }: ReportsParams): Period {
  const month = monthRange(monthOf(today));
  const range = { from: from ?? month.from, to: to ?? month.to };
  if (range.to < range.from) throw new AppError('END_BEFORE_START', MESSAGES.endBeforeStart);
  if (differenceInCalendarDays(parseISODate(range.to), parseISODate(range.from)) >= MAX_REPORT_DAYS) {
    throw new AppError('INVALID_INPUT', 'Choose a range of at most a year.');
  }
  return range;
}

/** Reports: days before today from the nightly snapshots, today and later live (spec §6 "History"). */
export async function loadReportsView(ctx: ViewContext, params: ReportsParams): Promise<ReportsView> {
  const data = await teamData(ctx, params);
  const range = reportRange(data.input.today, params);
  const yesterday = previousDay(data.input.today);
  const snapshots = await readSnapshots(ctx.db, ctx.orgId, {
    personIds: data.input.people.map((p) => p.id),
    range: { from: range.from, to: range.to < yesterday ? range.to : yesterday },
  });
  return buildReportsView(data, { range, snapshots });
}

async function calendarRows(ctx: ViewContext, team: TeamRow) {
  const org = scoped(ctx.orgId, ctx.db);
  const calendarId = team.holidayCalendarId;
  if (calendarId === null) return { calendar: null, days: [] };
  const [calendars, days] = await Promise.all([
    org.select(holidayCalendars, eq(holidayCalendars.id, calendarId)),
    org.select(holidays, eq(holidays.calendarId, calendarId)),
  ]);
  return { calendar: calendars[0] ?? null, days };
}

/** Settings: the team's settings, holidays and state mappings, and the signed-in user's own settings. */
export async function loadSettingsView(ctx: ViewContext, params: SettingsParams): Promise<SettingsView> {
  const team = await resolveTeam(ctx.db, ctx.orgId, params.team);
  const org = scoped(ctx.orgId, ctx.db);
  const [members, mappings, mine, calendar] = await Promise.all([
    org.select(people, eq(people.teamId, team.id)),
    org.select(stateMappings),
    org.select(userSettings, eq(userSettings.clerkUserId, ctx.clerkUserId)),
    calendarRows(ctx, team),
  ]);
  return buildSettingsView({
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
  });
}
