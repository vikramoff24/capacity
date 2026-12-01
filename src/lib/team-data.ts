import type { EngineInput } from '@/engine/types';

import type { WorkItemSource } from './domain';

/**
 * Everything the view builders need about one team: the engine's input plus the fields screens show that
 * the engine ignores (skills, source, links). Built from the database by `loadTeamData` and, in mock mode,
 * from a fixture with `teamDataFromInput`. Plain data, safe in the browser.
 */
export interface TeamInfo {
  id: string;
  name: string;
  timezone: string;
}

export interface PersonMeta {
  email: string | null;
  role: string | null;
  skills: string[];
  adoIdentity: string | null;
}

export interface WorkItemMeta {
  source: WorkItemSource;
  externalId: string | null;
  url: string | null;
  type: string;
  rawState: string;
  parentTitle: string | null;
  notes: string | null;
  isMissingFromLastImport: boolean;
}

export interface TeamData {
  team: TeamInfo;
  input: EngineInput;
  /** person id → screen-only fields. */
  people: Map<string, PersonMeta>;
  /** work item id → screen-only fields. */
  workItems: Map<string, WorkItemMeta>;
}

export const EMPTY_PERSON_META: PersonMeta = { email: null, role: null, skills: [], adoIdentity: null };

const defaultItemMeta = (id: string): WorkItemMeta => ({
  source: 'manual',
  externalId: id,
  url: null,
  type: 'Task',
  rawState: '',
  parentTitle: null,
  notes: null,
  isMissingFromLastImport: false,
});

/** Team data for an engine input with default screen fields (mock mode and tests). */
export function teamDataFromInput(input: EngineInput, team: TeamInfo): TeamData {
  return {
    team,
    input,
    people: new Map(input.people.map((p) => [p.id, EMPTY_PERSON_META])),
    workItems: new Map(input.workItems.map((w) => [w.id, defaultItemMeta(w.id)])),
  };
}

export const personMeta = (data: TeamData, personId: string): PersonMeta =>
  data.people.get(personId) ?? EMPTY_PERSON_META;

export const workItemMeta = (data: TeamData, workItemId: string): WorkItemMeta =>
  data.workItems.get(workItemId) ?? defaultItemMeta(workItemId);
