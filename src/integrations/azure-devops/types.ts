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

/** An iteration with its dates as Azure DevOps returns them (UTC timestamps), `null` when not set. */
export interface AdoIteration {
  path: string;
  startDate: string | null;
  finishDate: string | null;
}

export interface AzureDevOpsClient {
  /** Who the token belongs to; the cheapest call that proves the token works. */
  connectionData: () => Promise<AdoIdentity>;
  /** Ids of Tasks under `areaPath`, only those changed since `changedSince` (ISO timestamp) when given. */
  queryTaskIds: (params: { areaPath: string; changedSince: string | null }) => Promise<number[]>;
  /** The given fields of the given work items, fetched in chunks of `ADO_BATCH_SIZE`. */
  getWorkItems: (ids: number[], fields: readonly string[]) => Promise<AdoWorkItem[]>;
  /** Dates of each distinct iteration path (`Project\Sprint 24`); unknown paths are left out. */
  getIterations: (paths: string[]) => Promise<AdoIteration[]>;
}
