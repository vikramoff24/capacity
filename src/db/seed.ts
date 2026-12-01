import { DEFAULT_STATE_MAP, RAW_STATE_FOR } from '@/lib/domain';

import type { Database } from './client';
import { nov2026 } from './nov-2026';
import { ensureOrganisation } from './organisations';
import {
  allocations,
  holidayCalendars,
  holidays,
  leaves,
  people,
  stateMappings,
  teams,
  userSettings,
  workItems,
} from './schema';
import { scoped } from './scoped';

/** Who the seed is for: the demo organisation, its team and lead (mock mode signs in as this user). */
export const SEED = {
  clerkOrgId: 'org_seed_vidal_international',
  clerkUserId: 'user_seed_vikram',
  organisationName: 'Vidal International',
  teamName: 'Frontend',
  userName: 'Vikram',
  calendarName: 'India holidays',
  adoWorkItemUrl: 'https://dev.azure.com/vidal-international/Frontend/_workitems/edit/',
} as const;

const NUMERIC_ID = /^\d+$/;
const PERSON_ROLE = 'Developer';
const PERSON_SKILLS = ['React'];

export interface SeedOptions {
  clerkOrgId?: string;
  clerkUserId?: string;
}

export interface SeedResult {
  orgId: string;
  teamId: string;
  /** False when the organisation already had a team, so nothing was written. */
  created: boolean;
}

/** Work items with a numeric id are Azure DevOps Tasks; the rest (the manual "Referral") are manual. */
function workItemRow(teamId: string, item: (typeof nov2026.workItems)[number]) {
  const fromAdo = NUMERIC_ID.test(item.id);
  return {
    teamId,
    source: fromAdo ? ('azure_devops' as const) : ('manual' as const),
    externalId: fromAdo ? item.id : null,
    url: fromAdo ? `${SEED.adoWorkItemUrl}${item.id}` : null,
    title: item.title,
    type: 'Task',
    rawState: RAW_STATE_FOR[item.stateCategory],
    stateCategory: item.stateCategory,
    startDate: item.start,
    endDate: item.end,
    remainingDays: item.remainingDays,
    estimateDays: item.estimateDays,
  };
}

const lookup = (ids: Map<string, string>, key: string): string => {
  const id = ids.get(key);
  if (id === undefined) throw new Error(`Seed fixture refers to unknown id ${key}`);
  return id;
};

async function seedTeam(tx: Database, { orgId, clerkUserId }: { orgId: string; clerkUserId: string }) {
  const org = scoped(orgId, tx);
  const [calendar] = await org.insert(holidayCalendars, [{ name: SEED.calendarName }]);
  const [team] = await org.insert(teams, [{ name: SEED.teamName, holidayCalendarId: calendar?.id ?? null }]);
  if (!calendar || !team) throw new Error('Seed could not create the team');
  const { calendar: cal } = nov2026;
  await org.insert(
    holidays,
    cal.holidays.map((h) => ({ calendarId: calendar.id, date: h.date, name: h.name, isHalfDay: h.half })),
  );
  const personRows = await org.insert(
    people,
    nov2026.people.map((p) => ({
      teamId: team.id,
      name: p.name,
      role: PERSON_ROLE,
      skills: PERSON_SKILLS,
      capacityPct: p.capacityPct,
      isActive: p.active,
    })),
  );
  const personIds = new Map(nov2026.people.map((p, i) => [p.id, personRows[i]?.id ?? '']));
  const itemRows = await org.insert(
    workItems,
    nov2026.workItems.map((w) => workItemRow(team.id, w)),
  );
  const itemIds = new Map(nov2026.workItems.map((w, i) => [w.id, itemRows[i]?.id ?? '']));
  await org.insert(
    allocations,
    nov2026.allocations.map((a) => ({
      workItemId: lookup(itemIds, a.workItemId),
      personId: lookup(personIds, a.personId),
      pinnedPct: a.pinnedPct,
      startDate: a.start,
      endDate: a.end,
    })),
  );
  await org.insert(
    leaves,
    nov2026.leaves.map((l) => ({
      personId: lookup(personIds, l.personId),
      fromDate: l.from,
      toDate: l.to,
      isHalfFirstDay: l.halfFirst,
      isHalfLastDay: l.halfLast,
      type: l.type,
      status: l.status,
    })),
  );
  await org.insert(
    stateMappings,
    Object.entries(DEFAULT_STATE_MAP).map(([rawState, category]) => ({ rawState, category })),
  );
  await org.insert(userSettings, [{ clerkUserId }]);
  return team.id;
}

/**
 * Writes the November 2026 fixture as organisation "Vidal International", team "Frontend" and lead Vikram
 * (`pnpm db:seed`; mock mode seeds its in-memory database with it). Runs in one transaction. Safe to run
 * again: an organisation that already has a team is left alone.
 */
export async function seedNovember(db: Database, opts: SeedOptions = {}): Promise<SeedResult> {
  const clerkOrgId = opts.clerkOrgId ?? SEED.clerkOrgId;
  const clerkUserId = opts.clerkUserId ?? SEED.clerkUserId;
  return db.transaction(async (tx) => {
    const orgId = await ensureOrganisation(tx, clerkOrgId, SEED.organisationName);
    const [existing] = await scoped(orgId, tx).select(teams);
    if (existing) return { orgId, teamId: existing.id, created: false };
    return { orgId, teamId: await seedTeam(tx, { orgId, clerkUserId }), created: true };
  });
}
