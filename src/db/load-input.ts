import { eq, inArray } from 'drizzle-orm';

import type { Allocation, EngineInput, Leave, Person, WorkItem } from '@/engine/types';
import { notFound } from '@/lib/errors';
import type { PersonMeta, TeamData, WorkItemMeta } from '@/lib/team-data';

import type { Database } from './client';
import type { LoadEngineInput, TeamQuery } from './period-source';
import { allocations, holidays, leaves, people, teams, workItems } from './schema';
import { scoped } from './scoped';

export type TeamRow = typeof teams.$inferSelect;
type PersonRow = typeof people.$inferSelect;
type WorkItemRow = typeof workItems.$inferSelect;

const byCreationOrder = (a: TeamRow, b: TeamRow) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

/** The organisation's first team (oldest), or `undefined` when it has none yet. */
export async function findFirstTeam(db: Database, orgId: string): Promise<TeamRow | undefined> {
  const rows = await scoped(orgId, db).select(teams);
  return rows.sort(byCreationOrder)[0];
}

/**
 * The organisation's team `teamId`, or its first team (oldest) when `teamId` is absent: stage 1a has one
 * team per organisation. Throws `NOT_FOUND` when there is none, or when `teamId` is another organisation's.
 */
export async function resolveTeam(db: Database, orgId: string, teamId?: string): Promise<TeamRow> {
  const team =
    teamId === undefined
      ? await findFirstTeam(db, orgId)
      : (await scoped(orgId, db).select(teams, eq(teams.id, teamId)))[0];
  if (!team) throw notFound('Team');
  return team;
}

const toPerson = (r: PersonRow): Person => ({
  id: r.id,
  name: r.name,
  capacityPct: r.capacityPct,
  active: r.isActive,
});

const toWorkItem = (r: WorkItemRow): WorkItem => ({
  id: r.id,
  title: r.title,
  start: r.startDate,
  end: r.endDate,
  stateCategory: r.stateCategory,
  remainingDays: r.remainingDays,
  estimateDays: r.estimateDays,
});

const toPersonMeta = (r: PersonRow): PersonMeta => ({
  email: r.email,
  role: r.role,
  skills: r.skills,
  adoIdentity: r.adoIdentity,
});

const toWorkItemMeta = (r: WorkItemRow): WorkItemMeta => ({
  source: r.source,
  externalId: r.externalId,
  url: r.url,
  type: r.type,
  rawState: r.rawState,
  parentTitle: r.parentTitle,
  notes: r.notes,
  isMissingFromLastImport: r.isMissingFromLastImport,
});

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const byStartThenTitle = (a: WorkItemRow, b: WorkItemRow) =>
  (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999') || a.title.localeCompare(b.title);

/** People and work items of the team, then their leave and allocations: a fixed number of queries. */
async function loadRows(db: Database, orgId: string, team: TeamRow) {
  const org = scoped(orgId, db);
  const [holidayRows, personRows, itemRows] = await Promise.all([
    team.holidayCalendarId === null
      ? Promise.resolve([])
      : org.select(holidays, eq(holidays.calendarId, team.holidayCalendarId)),
    org.select(people, eq(people.teamId, team.id)),
    org.select(workItems, eq(workItems.teamId, team.id)),
  ]);
  const personIds = personRows.map((p) => p.id);
  const itemIds = itemRows.map((w) => w.id);
  const [leaveRows, allocationRows] = await Promise.all([
    personIds.length === 0 ? Promise.resolve([]) : org.select(leaves, inArray(leaves.personId, personIds)),
    itemIds.length === 0
      ? Promise.resolve([])
      : org.select(allocations, inArray(allocations.workItemId, itemIds)),
  ]);
  return { holidayRows, personRows, itemRows, leaveRows, allocationRows };
}

/**
 * Everything the screens need about one team, read with a fixed number of queries whatever the team size
 * (no N+1): the team, its holidays, people, work items, leave and allocations. People are sorted by name,
 * work items by start date (undated last) then title, holidays by date.
 */
export async function loadTeamData({ db, orgId, teamId, today }: TeamQuery): Promise<TeamData> {
  const team = await resolveTeam(db, orgId, teamId);
  const rows = await loadRows(db, orgId, team);
  const personRows = [...rows.personRows].sort(byName);
  const itemRows = [...rows.itemRows].sort(byStartThenTitle);
  const input: EngineInput = {
    today,
    calendar: {
      workingWeekdays: team.workingWeekdays,
      hoursPerDay: team.hoursPerDay,
      holidays: rows.holidayRows
        .map((h) => ({ date: h.date, name: h.name, half: h.isHalfDay }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    },
    people: personRows.map(toPerson),
    leaves: rows.leaveRows.map((l): Leave => ({
      id: l.id,
      personId: l.personId,
      from: l.fromDate,
      to: l.toDate,
      halfFirst: l.isHalfFirstDay,
      halfLast: l.isHalfLastDay,
      type: l.type,
      status: l.status,
    })),
    workItems: itemRows.map(toWorkItem),
    allocations: rows.allocationRows.map((a): Allocation => ({
      id: a.id,
      personId: a.personId,
      workItemId: a.workItemId,
      pinnedPct: a.pinnedPct,
      start: a.startDate,
      end: a.endDate,
    })),
  };
  return {
    team: { id: team.id, name: team.name, timezone: team.timezone },
    input,
    people: new Map(personRows.map((r) => [r.id, toPersonMeta(r)])),
    workItems: new Map(itemRows.map((r) => [r.id, toWorkItemMeta(r)])),
  };
}

/** The engine's input for a team on `today` (Task 10; the nightly snapshot and Reports use it). */
export const loadEngineInput: LoadEngineInput = async (query) => (await loadTeamData(query)).input;
