/** Shared plumbing for `commitImport`: the transaction's scope, tallies and the keyed upsert. */
import { sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { randomUUID } from 'node:crypto';

import { excluded, type OrgTable, type Scoped, type ScopedConflictSet, type ScopedInsert } from '@/db/scoped';

export interface CommitContext {
  /** Scoped to the organisation and bound to the commit's transaction. */
  org: Scoped;
  teamId: string;
  tally: { created: number; updated: number };
  workItemTally: { created: number; updated: number };
}

/** `coalesce(excluded.col, col)`: the import's value when it has one, else the row keeps its own. */
export const importedOrKept = (column: PgColumn) => sql`coalesce(${excluded(column)}, ${column})`;

/** The first of each key, in order (a repeated key would make one upsert touch a row twice). */
export function firstByKey<T>(rows: readonly T[], keyOf: (row: T) => string): { key: string; row: T }[] {
  const seen = new Map<string, T>();
  rows.forEach((row) => {
    const key = keyOf(row);
    if (!seen.has(key)) seen.set(key, row);
  });
  return [...seen].map(([key, row]) => ({ key, row }));
}

export interface KeyedUpsert<T extends OrgTable> {
  /** Natural key → id of the rows already in the database. */
  existing: ReadonlyMap<string, string>;
  rows: { key: string; row: ScopedInsert<T> }[];
  set: ScopedConflictSet<T>;
}

/**
 * Writes `rows` in one statement: a row whose natural key is in `existing` updates that row (by id, with
 * `set`), any other is created. Counts both and returns natural key → id for every written row.
 */
export async function upsertByKey<T extends OrgTable>(
  ctx: CommitContext,
  table: T,
  spec: KeyedUpsert<T>,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const rows = spec.rows.map(({ key, row }) => {
    const found = spec.existing.get(key);
    if (found === undefined) ctx.tally.created += 1;
    else ctx.tally.updated += 1;
    const id = found ?? randomUUID();
    ids.set(key, id);
    return { ...row, id };
  });
  await ctx.org.upsert(table, { rows, target: [table.id], set: spec.set });
  return ids;
}

/** Looks up an import key, failing the whole commit when the preview refers to something it lacks. */
export function resolve(ids: ReadonlyMap<string, string>, key: string, what: string): string {
  const id = ids.get(key);
  if (id === undefined) throw new Error(`The import refers to ${what} "${key}", which it does not contain.`);
  return id;
}
