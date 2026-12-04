import type { ADO_ERROR_CODES } from './constants';

export type AdoErrorCode = (typeof ADO_ERROR_CODES)[number];

export interface AdoConnectionConfig {
  /** `https://dev.azure.com/<organisation>` (a trailing slash is ignored). */
  organizationUrl: string;
  project: string;
  /** The plain personal access token: exists only inside `src/integrations/**` and the settings actions. */
  token: string;
}

/** Seams for tests: the fetch to use, the jitter source and the per-call timeout. */
export interface AdoClientDeps {
  fetch?: typeof fetch;
  /** Returns a number in [0, 1); scales the backoff jitter. */
  random?: () => number;
  timeoutMs?: number;
}

export interface AdoIdentity {
  displayName: string;
  uniqueName: string;
}

/** A work item as Azure DevOps returns it: field reference name → raw value (Task 13 parses the fields). */
export interface AdoWorkItem {
  id: number;
  rev: number;
  fields: Record<string, unknown>;
  url: string | null;
}

export interface TaskQueryParams {
  /** Azure DevOps email addresses of team members to match `[System.AssignedTo]`. */
  assignees: readonly string[];
  /** Start date field reference name (e.g. `Microsoft.VSTS.Scheduling.StartDate`). */
  startField: string;
  /** End date field reference name (e.g. `Custom.EndDate`). */
  endField: string;
  /** Only Tasks changed since this ISO timestamp when given. */
  changedSince: string | null;
}

export interface AzureDevOpsClient {
  /** Who the token belongs to; the cheapest call that proves the token works. */
  connectionData: () => Promise<AdoIdentity>;
  /** Checks that the configured project exists and is readable with the token. */
  checkProject: () => Promise<void>;
  /** Ids of dated Tasks assigned to `assignees`, optionally only those changed since `changedSince`. */
  queryTaskIds: (params: TaskQueryParams) => Promise<number[]>;
  /** The given fields of the given work items, fetched in chunks of `ADO_BATCH_SIZE`. */
  getWorkItems: (ids: number[], fields: readonly string[]) => Promise<AdoWorkItem[]>;
}
