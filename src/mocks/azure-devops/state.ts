/**
 * An in-memory Azure DevOps for mock mode and tests: the six-developer November 2026 team's work items (the same
 * ones as the canvas and `tests/fixtures/nov-2026.ts`) as Azure DevOps stores them, plus two sprints.
 * Edit a ticket with `store.update(id, fields)` to "change Azure DevOps"; the MSW handlers serve the store.
 */
export const ADO_MOCK_ORGANIZATION_URL = 'https://dev.azure.com/mock-org';
export const ADO_MOCK_PROJECT = 'Vidal International';
export const ADO_MOCK_AREA_PATH = `${ADO_MOCK_PROJECT}\\Frontend`;
export const ADO_MOCK_USER = { displayName: 'Vikram', uniqueName: 'vikram@example.com' };

/** Asia/Kolkata is UTC+5:30 all year (no daylight saving). */
const TEAM_UTC_OFFSET_MINUTES = 330;
const MS_PER_MINUTE = 60_000;
/** Every seeded item was last changed before "today" (10 Nov), so incremental syncs start empty. */
const SEEDED_CHANGED_DATE = '2026-11-09T04:30:00Z';
const SPRINT_23 = `${ADO_MOCK_PROJECT}\\Sprint 23`;
const SPRINT_24 = `${ADO_MOCK_PROJECT}\\Sprint 24`;
const SPRINT_23_LAST_DAY = '2026-11-13';

/** Midnight of a team-timezone date as the UTC timestamp Azure DevOps stores (`2026-11-12` → `2026-11-11T18:30:00Z`). */
export function adoDate(isoDate: string): string {
  const utcMidnight = Date.parse(`${isoDate}T00:00:00Z`);
  return new Date(utcMidnight - TEAM_UTC_OFFSET_MINUTES * MS_PER_MINUTE).toISOString().replace('.000Z', 'Z');
}

export interface AdoMockWorkItem {
  id: number;
  rev: number;
  fields: Record<string, unknown>;
}

export interface AdoMockIteration {
  path: string;
  startDate: string;
  finishDate: string;
}

/** An Azure DevOps identity as `System.AssignedTo` holds it (`Yasir` → `yasir@example.com`). */
export const adoIdentity = (name: string) => ({
  displayName: name,
  uniqueName: `${name.toLowerCase()}@example.com`,
});

interface Seed {
  id: number;
  title: string;
  /** `YYYY-MM-DD` in the team's timezone, or `null` for a backlog item. */
  start: string | null;
  end: string | null;
  state: 'New' | 'Active';
  assignee: string | null;
  type?: string;
}

const SEEDS: readonly Seed[] = [
  {
    id: 80021,
    title: 'PA linked PHARMA Automation – Claims',
    start: '2026-10-27',
    end: '2026-11-04',
    state: 'Active',
    assignee: 'Vaibhav',
  },
  {
    id: 93338,
    title: 'QNDC Codes enhancement',
    start: '2026-11-06',
    end: '2026-11-06',
    state: 'Active',
    assignee: 'Vaibhav',
  },
  {
    id: 65988,
    title: 'Override of denial codes – remarks',
    start: '2026-11-01',
    end: '2026-11-05',
    state: 'Active',
    assignee: 'Sanskar',
  },
  { id: 28143, title: '28143', start: '2026-10-19', end: '2026-11-11', state: 'Active', assignee: 'Shrey' },
  {
    id: 87628,
    title: 'Record trust timestamp on OTP validation',
    start: '2026-11-04',
    end: '2026-11-24',
    state: 'Active',
    assignee: 'Vishok',
  },
  {
    id: 97810,
    title: 'Capture and log login source IPs',
    start: '2026-11-05',
    end: '2026-11-18',
    state: 'Active',
    assignee: 'Aditiya',
  },
  {
    id: 98324,
    title: 'New travel certificate in MVHI receipt',
    start: '2026-11-12',
    end: '2026-11-13',
    state: 'New',
    assignee: 'Aditiya',
  },
  {
    id: 82174,
    title: 'Associated provider for individual members',
    start: '2026-11-09',
    end: '2026-11-30',
    state: 'Active',
    assignee: 'Vaibhav',
  },
  {
    id: 25982,
    title: 'MOPH – Claims IDS field mapping',
    start: '2026-11-01',
    end: '2026-11-13',
    state: 'Active',
    assignee: 'Yasir',
  },
  {
    id: 83869,
    title: 'Agent code / licence no issue',
    start: '2026-11-16',
    end: '2026-11-16',
    state: 'New',
    assignee: 'Yasir',
  },
  {
    id: 101010,
    title: 'Age restriction for family limit (child)',
    start: '2026-11-17',
    end: '2026-11-19',
    state: 'New',
    assignee: 'Yasir',
  },
  // Backlog items are not Tasks, so a sync (Tasks only) never sees them.
  {
    id: 100803,
    title: 'Enhancements for provider policy guidelines',
    start: null,
    end: null,
    state: 'New',
    assignee: 'Vishok',
    type: 'Product Backlog Item',
  },
  {
    id: 97407,
    title: 'FR2 & FR3 – appeal remarks categorisation',
    start: null,
    end: null,
    state: 'New',
    assignee: null,
    type: 'Product Backlog Item',
  },
];

const ITERATIONS: readonly AdoMockIteration[] = [
  { path: SPRINT_23, startDate: '2026-11-02T00:00:00Z', finishDate: '2026-11-13T00:00:00Z' },
  { path: SPRINT_24, startDate: '2026-11-16T00:00:00Z', finishDate: '2026-11-27T00:00:00Z' },
];

function seedItem(seed: Seed): AdoMockWorkItem {
  const inSprint23 = seed.end !== null && seed.end <= SPRINT_23_LAST_DAY;
  const fields: Record<string, unknown> = {
    'System.Id': seed.id,
    'System.WorkItemType': seed.type ?? 'Task',
    'System.Title': seed.title,
    'System.State': seed.state,
    'System.AreaPath': ADO_MOCK_AREA_PATH,
    'System.IterationPath': inSprint23 ? SPRINT_23 : SPRINT_24,
    'System.ChangedDate': SEEDED_CHANGED_DATE,
  };
  if (seed.assignee) fields['System.AssignedTo'] = adoIdentity(seed.assignee);
  if (seed.start) fields['Microsoft.VSTS.Scheduling.StartDate'] = adoDate(seed.start);
  if (seed.end) fields['Microsoft.VSTS.Scheduling.FinishDate'] = adoDate(seed.end);
  return { id: seed.id, rev: 1, fields };
}

export interface AzureDevOpsStore {
  /** Every work item, Tasks and others, in id order. */
  list: () => AdoMockWorkItem[];
  get: (id: number) => AdoMockWorkItem | undefined;
  /**
   * Edits a ticket as someone in Azure DevOps would: merges `fields` (a `null` value clears the field), bumps
   * `rev` and sets `System.ChangedDate` to `now`. Returns the updated item, or `undefined` for an unknown id.
   */
  update: (id: number, fields: Record<string, unknown>, now?: Date) => AdoMockWorkItem | undefined;
  iterations: () => AdoMockIteration[];
  /** Back to the seeded November data. */
  reset: () => void;
}

const copy = (item: AdoMockWorkItem): AdoMockWorkItem => ({ ...item, fields: { ...item.fields } });

export function createAzureDevOpsStore(): AzureDevOpsStore {
  let items = new Map<number, AdoMockWorkItem>();
  const reset = () => {
    items = new Map(SEEDS.map((seed) => [seed.id, seedItem(seed)]));
  };
  reset();

  return {
    list: () => [...items.values()].sort((a, b) => a.id - b.id).map(copy),
    get: (id) => {
      const item = items.get(id);
      return item && copy(item);
    },
    update: (id, fields, now = new Date()) => {
      const item = items.get(id);
      if (!item) return undefined;
      const merged = { ...item.fields, ...fields, 'System.ChangedDate': now.toISOString() };
      const kept = Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null));
      const updated = { id, rev: item.rev + 1, fields: kept };
      items.set(id, updated);
      return copy(updated);
    },
    iterations: () => ITERATIONS.map((i) => ({ ...i })),
    reset,
  };
}
