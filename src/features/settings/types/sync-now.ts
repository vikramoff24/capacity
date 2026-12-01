/** What "Sync now" reports: counts are rows written (work items and their allocations together). */
export interface SyncNowResult {
  /** `running` when another sync of the team was already going; nothing was done. */
  status: 'ok' | 'partial' | 'running';
  created: number;
  updated: number;
  markedMissing: number;
  /** Tasks with a problem (no dates, unknown state or person …). */
  problems: number;
}
