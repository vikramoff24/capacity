'use server';

import { eq } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { resolveTeam, type TeamRow } from '@/db/load-input';
import { holidayCalendars, holidays, leaves, people, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { type ActionResult, AppError, MESSAGES, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';
import { teamData } from '@/server/team-loader';

import {
  type CreateHolidayInput,
  createHolidaySchema,
  type CreateLeaveInput,
  createLeaveSchema,
  type LeaveImpactInput,
  leaveImpactInputSchema,
  type UpdateLeaveInput,
  updateLeaveSchema,
} from '../schema/leave-schema';
import type { LeaveImpact } from '../types/leave-view';
import { leaveImpact } from '../utils/leave-impact';

type Saved = ActionResult<{ id: string }>;

function assertOrdered(from: string, to: string): void {
  if (to < from) throw new AppError('END_BEFORE_START', MESSAGES.endBeforeStart);
}

/** Records leave for a person of this organisation. */
export async function createLeave(input: CreateLeaveInput): Promise<Saved> {
  return runAction(createLeaveSchema, input, async ({ db, orgId }, leave) => {
    assertOrdered(leave.from, leave.to);
    const org = scoped(orgId, db);
    const [person] = await org.select(people, eq(people.id, leave.personId));
    if (!person) throw notFound('Person');
    const { from, to, halfFirst, halfLast, ...rest } = leave;
    const [row] = await org.insert(leaves, [
      { ...rest, fromDate: from, toDate: to, isHalfFirstDay: halfFirst, isHalfLastDay: halfLast },
    ]);
    if (!row) throw notFound('Leave');
    return { id: row.id };
  });
}

/** Changes a leave record (dates, half days, type, status, note); the merged dates must stay in order. */
export async function updateLeave(input: UpdateLeaveInput): Promise<Saved> {
  return runAction(
    updateLeaveSchema,
    input,
    async ({ db, orgId }, { id, from, to, halfFirst, halfLast, ...rest }) => {
      const org = scoped(orgId, db);
      const [current] = await org.select(leaves, eq(leaves.id, id));
      if (!current) throw notFound('Leave');
      const fromDate = from ?? current.fromDate;
      const toDate = to ?? current.toDate;
      assertOrdered(fromDate, toDate);
      const [row] = await org.update(leaves, id, {
        ...rest,
        fromDate,
        toDate,
        isHalfFirstDay: halfFirst ?? current.isHalfFirstDay,
        isHalfLastDay: halfLast ?? current.isHalfLastDay,
      });
      if (!row) throw notFound('Leave');
      return { id: row.id };
    },
  );
}

/** The team's holiday calendar, created (and linked to the team) when it has none. */
async function calendarOf(tx: Database, { orgId, team }: { orgId: string; team: TeamRow }): Promise<string> {
  if (team.holidayCalendarId !== null) return team.holidayCalendarId;
  const org = scoped(orgId, tx);
  const [calendar] = await org.insert(holidayCalendars, [{ name: `${team.name} holidays` }]);
  if (!calendar) throw notFound('Holiday calendar');
  await org.update(teams, team.id, { holidayCalendarId: calendar.id });
  return calendar.id;
}

/** Adds a holiday to the team's calendar (creating the calendar on first use), in one transaction. */
export async function createHoliday(input: CreateHolidayInput): Promise<Saved> {
  return runAction(createHolidaySchema, input, async ({ db, orgId }, { teamId, date, name, half }) => {
    const team = await resolveTeam(db, orgId, teamId);
    return db.transaction(async (tx) => {
      const calendarId = await calendarOf(tx, { orgId, team });
      const [row] = await scoped(orgId, tx).insert(holidays, [{ calendarId, date, name, isHalfDay: half }]);
      if (!row) throw notFound('Holiday');
      return { id: row.id };
    });
  });
}

/** What a leave draft would affect (the Add leave form's impact line). Reads only; writes nothing. */
export async function previewLeaveImpact(input: LeaveImpactInput): Promise<ActionResult<LeaveImpact>> {
  return runAction(
    leaveImpactInputSchema,
    input,
    async (ctx, { teamId, personId, from, to, halfLast, status }) => {
      assertOrdered(from, to);
      const data = await teamData(ctx, { team: teamId });
      if (!data.input.people.some((p) => p.id === personId)) throw notFound('Person');
      return leaveImpact(data, {
        id: 'draft',
        personId,
        from,
        to,
        halfFirst: false,
        halfLast,
        type: 'draft',
        status,
      });
    },
  );
}
