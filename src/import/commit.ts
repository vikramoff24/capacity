/**
 * Writes an `ImportPreview` (Excel tracker, Azure DevOps CSV, and the polling sync in Task 13) for one
 * team, in one transaction, through `scoped` only. Every kind of row is upserted by its natural key, so
 * committing the same preview twice creates nothing new (Review Focus 5):
 * - person: `(team, normalised name)`; the import never renames or moves a person.
 * - work item / allocation: see `commit-work-items.ts`.
 * - leave: `(person, from, to)`.
 * - holiday: `(team's holiday calendar, date)`; the team gets a calendar on its first holiday import.
 * Items of the imported sources that the preview lacks are flagged `missing_from_last_import`, never
 * deleted; the flag clears when they come back. A preview with no work items flags nothing.
 */
import { eq, inArray, sql } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { holidayCalendars, holidays, leaves, people, teams } from '@/db/schema';
import { excluded, scoped } from '@/db/scoped';

import { type CommitContext, firstByKey, importedOrKept, resolve, upsertByKey } from './commit-context';
import { commitAllocations, commitWorkItems, markMissing } from './commit-work-items';
import { matchKey } from './normalise';
import { type ImportPreview, importPreviewSchema } from './types';

export interface CommitScope {
  orgId: string;
  teamId: string;
  /**
   * Flag the team's items of the imported sources that the preview lacks (default true: a full file).
   * The incremental sync (Task 13) passes false, since it sends only the items that changed.
   */
  markMissing?: boolean;
}

export interface CommitResult {
  /** Rows created and updated, over people, work items, allocations, leave and holidays. */
  created: number;
  updated: number;
  /** Work items newly flagged as missing from this import. */
  markedMissing: number;
}

type Team = typeof teams.$inferSelect;

async function loadTeam(ctx: CommitContext): Promise<Team> {
  const [team] = await ctx.org.select(teams, eq(teams.id, ctx.teamId));
  if (!team) throw new Error('That team does not exist in this organisation.');
  return team;
}

const keptOrImportedRole = sql`coalesce(nullif(trim(${people.role}), ''), ${excluded(people.role)})`;
const importedOrKeptSkills = sql`case when cardinality(${excluded(people.skills)}) > 0 then ${excluded(people.skills)} else ${people.skills} end`;

/** Upserts the preview's people; returns person key → id for them and the team's existing people. */
async function commitPeople(ctx: CommitContext, preview: ImportPreview): Promise<Map<string, string>> {
  const stored = await ctx.org.select(people, eq(people.teamId, ctx.teamId));
  const existing = new Map(stored.map((p) => [matchKey(p.name), p.id]));
  const written = await upsertByKey(ctx, people, {
    existing,
    rows: firstByKey(preview.people, (p) => p.key).map(({ key, row: p }) => ({
      key,
      row: { teamId: ctx.teamId, name: p.name, role: p.role, skills: p.skills, isActive: p.active },
    })),
    set: {
      role: keptOrImportedRole,
      skills: importedOrKeptSkills,
      isActive: excluded(people.isActive),
    },
  });
  return new Map([...existing, ...written]);
}

async function commitLeaves(
  ctx: CommitContext,
  preview: ImportPreview,
  personIds: ReadonlyMap<string, string>,
): Promise<void> {
  if (preview.leaves.length === 0) return;
  const rows = preview.leaves.map((l) => ({ l, personId: resolve(personIds, l.personKey, 'person') }));
  const stored = await ctx.org.select(
    leaves,
    inArray(
      leaves.personId,
      rows.map((r) => r.personId),
    ),
  );
  await upsertByKey(ctx, leaves, {
    existing: new Map(stored.map((l) => [`${l.personId}|${l.fromDate}|${l.toDate}`, l.id])),
    rows: firstByKey(rows, (r) => `${r.personId}|${r.l.from}|${r.l.to}`).map(
      ({ key, row: { l, personId } }) => ({
        key,
        row: {
          personId,
          fromDate: l.from,
          toDate: l.to,
          isHalfFirstDay: l.halfFirst,
          isHalfLastDay: l.halfLast,
          type: l.type,
          status: l.status,
          note: l.note,
        },
      }),
    ),
    set: {
      type: excluded(leaves.type),
      status: excluded(leaves.status),
      isHalfFirstDay: excluded(leaves.isHalfFirstDay),
      isHalfLastDay: excluded(leaves.isHalfLastDay),
      note: importedOrKept(leaves.note),
    },
  });
}

/** The team's holiday calendar, created (and linked to the team) when it has none. */
async function holidayCalendarId(ctx: CommitContext, team: Team): Promise<string> {
  if (team.holidayCalendarId !== null) return team.holidayCalendarId;
  const [calendar] = await ctx.org.insert(holidayCalendars, [{ name: `${team.name} holidays` }]);
  if (!calendar) throw new Error('Could not create the holiday calendar.');
  await ctx.org.update(teams, team.id, { holidayCalendarId: calendar.id });
  return calendar.id;
}

async function commitHolidays(ctx: CommitContext, preview: ImportPreview, team: Team): Promise<void> {
  if (preview.holidays.length === 0) return;
  const calendarId = await holidayCalendarId(ctx, team);
  const stored = await ctx.org.select(holidays, eq(holidays.calendarId, calendarId));
  await upsertByKey(ctx, holidays, {
    existing: new Map(stored.map((h) => [h.date, h.id])),
    rows: firstByKey(preview.holidays, (h) => h.date).map(({ key, row: h }) => ({
      key,
      row: { calendarId, date: h.date, name: h.name, isHalfDay: h.half },
    })),
    set: { name: excluded(holidays.name), isHalfDay: excluded(holidays.isHalfDay) },
  });
}

async function commitAll(ctx: CommitContext, preview: ImportPreview, flagMissing: boolean): Promise<number> {
  const team = await loadTeam(ctx);
  const personIds = await commitPeople(ctx, preview);
  const beforeItems = { ...ctx.tally };
  const itemIds = await commitWorkItems(ctx, preview.workItems);
  ctx.workItemTally = {
    created: ctx.tally.created - beforeItems.created,
    updated: ctx.tally.updated - beforeItems.updated,
  };
  const mirrored = preview.workItems.filter((w) => w.source === 'azure_devops');
  await commitAllocations(ctx, preview.allocations, {
    people: personIds,
    items: itemIds,
    mirroredItemIds: mirrored.map((w) => resolve(itemIds, w.key, 'work item')),
  });
  await commitLeaves(ctx, preview, personIds);
  await commitHolidays(ctx, preview, team);
  if (!flagMissing) return 0;
  const sources = [...new Set(preview.workItems.map((w) => w.source))];
  const adoHasUrl = mirrored.length > 0 ? mirrored.some((w) => w.url !== null) : undefined;
  return markMissing(ctx, { sources, ids: [...itemIds.values()], adoHasUrl });
}

async function runCommit(
  db: Database,
  scope: CommitScope,
  input: ImportPreview,
): Promise<{
  tally: CommitContext['tally'];
  workItemTally: CommitContext['workItemTally'];
  markedMissing: number;
}> {
  const preview = importPreviewSchema.parse(input);
  return db.transaction(async (tx) => {
    const ctx: CommitContext = {
      org: scoped(scope.orgId, tx),
      teamId: scope.teamId,
      tally: { created: 0, updated: 0 },
      workItemTally: { created: 0, updated: 0 },
    };
    const markedMissing = await commitAll(ctx, preview, scope.markMissing ?? true);
    return { tally: ctx.tally, workItemTally: ctx.workItemTally, markedMissing };
  });
}

/**
 * Commits the preview for `scope.teamId` in `scope.orgId`, all or nothing. Throws when the team isn't
 * the organisation's, the preview is invalid, or a row refers to a person or work item it doesn't have.
 */
export async function commitImport(
  db: Database,
  scope: CommitScope,
  input: ImportPreview,
): Promise<CommitResult> {
  const { tally, markedMissing } = await runCommit(db, scope, input);
  return { ...tally, markedMissing };
}

/** Commits a sync preview and returns work-item-only counts (never counting allocation rows). */
export async function commitSyncImport(
  db: Database,
  scope: CommitScope,
  input: ImportPreview,
): Promise<CommitResult> {
  const { workItemTally, markedMissing } = await runCommit(db, scope, input);
  return { ...workItemTally, markedMissing };
}
