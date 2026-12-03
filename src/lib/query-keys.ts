/**
 * The one query-key factory (docs/react-coding-standards.md § 5). Every key is an array that starts with
 * the feature name and the team, so `queryKeys.scope(view, teamId)` matches every key of that view.
 */
export const VIEW_NAMES = [
  'overview',
  'timeline',
  'people',
  'work-items',
  'leave',
  'reports',
  'settings',
] as const;
export type ViewName = (typeof VIEW_NAMES)[number];

/** The team every key names when the page has not chosen one: the organisation's first team. */
export const CURRENT_TEAM = 'current';

/** The `teamId` field an action should get: none for the default team, so the server picks it. */
export const teamInput = (teamId: string): { teamId?: string } => (teamId === CURRENT_TEAM ? {} : { teamId });

/** The fields of an Add leave draft that change its impact. */
export interface LeaveDraftKey {
  personId: string;
  from: string;
  to: string;
  halfLast: boolean;
  status: 'approved' | 'pending';
}

export type WorkItemsTab = 'scheduled' | 'backlog';

export const queryKeys = {
  overview: (teamId: string, week: string | null = null) => ['overview', teamId, week] as const,
  timeline: (teamId: string, personId: string | null, month: string | null) =>
    ['timeline', teamId, personId, month] as const,
  people: (teamId: string) => ['people', teamId] as const,
  workItems: (teamId: string, tab: WorkItemsTab) => ['work-items', teamId, tab] as const,
  leave: (teamId: string, month: string | null) => ['leave', teamId, month] as const,
  /** What a leave draft would affect; under `leave`, so a leave change refreshes it. */
  leaveImpact: (teamId: string, draft: LeaveDraftKey | null) =>
    draft === null
      ? (['leave', teamId, 'impact'] as const)
      : ([
          'leave',
          teamId,
          'impact',
          draft.personId,
          draft.from,
          draft.to,
          draft.halfLast,
          draft.status,
        ] as const),
  reports: (teamId: string, from: string, to: string) => ['reports', teamId, from, to] as const,
  settings: (teamId: string) => ['settings', teamId] as const,
  /** Prefix of every key of `view` for the team; use it to invalidate. */
  scope: (view: ViewName, teamId: string) => [view, teamId] as const,
};

/** Every view: what an action that changes everything (an import, a holiday) invalidates. */
export const ALL_VIEWS: readonly ViewName[] = VIEW_NAMES;

/** Views whose numbers depend on dates, allocations or effort. */
export const LOAD_VIEWS: readonly ViewName[] = ['overview', 'timeline', 'people', 'work-items', 'reports'];
