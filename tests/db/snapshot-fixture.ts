import type { Database } from '@/db/client';
import { ensureOrganisation } from '@/db/organisations';
import type { LoadEngineInput } from '@/db/period-source';
import { people, teams } from '@/db/schema';
import { scoped } from '@/db/scoped';
import type { EngineInput } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

export interface SeededTeam {
  orgId: string;
  teamId: string;
  /** Fixture person id (`aditiya`) → database id. */
  ids: Map<string, string>;
}

/** An organisation with one team and the six `nov2026` people. */
export async function seedNovemberTeam(db: Database, clerkOrgId: string): Promise<SeededTeam> {
  const orgId = await ensureOrganisation(db, clerkOrgId, clerkOrgId);
  const org = scoped(orgId, db);
  const [team] = await org.insert(teams, [{ name: 'Frontend' }]);
  const rows = await org.insert(
    people,
    nov2026.people.map((p) => ({ teamId: team!.id, name: p.name })),
  );
  const ids = new Map(nov2026.people.map((p, i) => [p.id, rows[i]!.id]));
  return { orgId, teamId: team!.id, ids };
}

/** `input` with every person id replaced by its database id. */
export function withDbIds(input: EngineInput, ids: Map<string, string>): EngineInput {
  const id = (personId: string) => ids.get(personId) ?? personId;
  return {
    ...input,
    people: input.people.map((p) => ({ ...p, id: id(p.id) })),
    leaves: input.leaves.map((l) => ({ ...l, personId: id(l.personId) })),
    allocations: input.allocations.map((a) => ({ ...a, personId: id(a.personId) })),
  };
}

/**
 * Stands in for Task 10's `loadEngineInput`: serves whatever `current()` returns (with database person ids)
 * for the seeded team, and records each call.
 */
export function fakeLoader(team: SeededTeam, current: () => EngineInput) {
  const calls: { orgId: string; teamId: string; today: string }[] = [];
  const load: LoadEngineInput = ({ orgId, teamId, today }) => {
    calls.push({ orgId, teamId, today });
    if (orgId !== team.orgId || teamId !== team.teamId) return Promise.reject(new Error('unknown team'));
    return Promise.resolve({ ...withDbIds(current(), team.ids), today });
  };
  return { load, calls };
}
