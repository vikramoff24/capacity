import { and, gte, inArray, lte } from 'drizzle-orm';

import type { Period } from '@/engine/period';
import { snapshotItemsSchema, type SnapshotRow } from '@/engine/snapshot';

import type { Database } from './client';
import { dailySnapshots } from './schema';
import { scoped } from './scoped';

/** Stores a night's snapshot rows for one organisation; re-running the same date replaces them. */
export function writeSnapshots(db: Database, orgId: string, rows: SnapshotRow[]): Promise<number> {
  return scoped(orgId, db).upsertSnapshots(
    rows.map(({ overloaded, ...row }) => ({ ...row, isOverloaded: overloaded })),
  );
}

export interface SnapshotQuery {
  personIds: string[];
  range: Period;
}

/** The organisation's stored snapshots for `personIds` from `range.from` to `range.to`, items zod-parsed. */
export async function readSnapshots(
  db: Database,
  orgId: string,
  { personIds, range }: SnapshotQuery,
): Promise<SnapshotRow[]> {
  if (personIds.length === 0 || range.from > range.to) return [];
  const rows = await scoped(orgId, db).select(
    dailySnapshots,
    and(
      inArray(dailySnapshots.personId, personIds),
      gte(dailySnapshots.date, range.from),
      lte(dailySnapshots.date, range.to),
    ),
  );
  return rows.map((r) => ({
    personId: r.personId,
    date: r.date,
    available: r.available,
    load: r.load,
    leave: r.leave,
    overloaded: r.isOverloaded,
    items: snapshotItemsSchema.parse(r.items),
  }));
}
