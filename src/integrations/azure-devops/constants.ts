/** Azure DevOps REST API settings (engineering standards § 1 and § 3). */
export const ADO_API_VERSION = '7.1';
/** `workitemsbatch` accepts at most 200 ids per call. */
export const ADO_BATCH_SIZE = 200;
/** Every outbound call gives up after this long. */
export const OUTBOUND_TIMEOUT_MS = 10_000;
/** Attempts per call, the first one included; only timeouts, 429 and 5xx are retried. */
export const ADO_MAX_ATTEMPTS = 3;
/** First backoff wait; it doubles each retry, plus up to the same again as random jitter. */
export const ADO_BACKOFF_BASE_MS = 500;
export const MS_PER_SECOND = 1_000;
/** Settings warns this many days before the token's expiry date. */
export const TOKEN_EXPIRY_WARNING_DAYS = 14;
/** The only work item type stage 1a syncs. */
export const ADO_TASK_TYPE = 'Task';

export const ADO_ERROR_CODES = [
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'UNAVAILABLE',
  'BAD_RESPONSE',
] as const;

/** Sync errors that mean the token no longer works: the connection stops until the lead replaces it. */
export const ADO_STOPPING_ERRORS: readonly string[] = ['UNAUTHORIZED', 'FORBIDDEN'];

/** Fields a sync reads from every Task (Task 13 maps them). */
export const ADO_TASK_FIELDS = [
  'System.Id',
  'System.WorkItemType',
  'System.Title',
  'System.State',
  'System.AreaPath',
  'System.IterationPath',
  'System.AssignedTo',
  'System.ChangedDate',
  'System.Parent',
  'Microsoft.VSTS.Scheduling.StartDate',
  'Microsoft.VSTS.Scheduling.FinishDate',
  'Microsoft.VSTS.Scheduling.RemainingWork',
  'Microsoft.VSTS.Scheduling.OriginalEstimate',
] as const;

/** The scheduler polls every connected team this often (Vercel Cron in production, `pnpm sync:dev` locally). */
export const SYNC_INTERVAL_MINUTES = 5;
/** A run that started less than this long ago and hasn't finished holds the lock: no overlapping runs. */
export const SYNC_LOCK_MINUTES = 4;
/** Each incremental query reaches back this far before the last success, so no change falls in a gap. */
export const SYNC_OVERLAP_MINUTES = 5;
/** Reconcile (flag Tasks gone from the area path) on the first successful run of each such window. */
export const RECONCILE_INTERVAL_MINUTES = 60;
export const MS_PER_MINUTE = 60_000;
