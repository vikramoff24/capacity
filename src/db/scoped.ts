import { and, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { toSnakeCase } from 'drizzle-orm/casing';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { z } from 'zod';

import { type Database, getDb } from './client';
import { dailySnapshots, people } from './schema';

/** A table that belongs to an organisation: every table except `organisations` itself. */
export type OrgTable = PgTable & { id: PgColumn; organisationId: PgColumn };

/** Columns a caller may never set: the scope sets `organisation_id`; ids and timestamps are the database's. */
type Managed = 'id' | 'organisationId' | 'createdAt' | 'updatedAt';

export type ScopedInsert<T extends OrgTable> = Omit<T['$inferInsert'], Managed>;
export type ScopedPatch<T extends OrgTable> = Partial<ScopedInsert<T>>;
type Row<T extends OrgTable> = T['$inferSelect'];
type Values = Record<string, unknown>;

interface Scope {
  db: Database;
  organisationId: string;
}

const orgIdSchema = z.uuid();

/** Drops the keys the caller must not set, whatever the static type let through. */
function withoutManaged(values: object): Values {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([key]) => !['id', 'organisationId', 'createdAt', 'updatedAt'].includes(key),
    ),
  );
}

function own(scope: Scope, table: OrgTable, id?: string): SQL | undefined {
  return and(eq(table.organisationId, scope.organisationId), id === undefined ? undefined : eq(table.id, id));
}

/*
 * Drizzle's builders can't infer row types for a generic table, so each query is written against `OrgTable`
 * and the overload signature above it states the row type Drizzle returns for the concrete table.
 */

function selectRows<T extends OrgTable>(scope: Scope, table: T, where?: SQL): Promise<Row<T>[]>;
function selectRows(scope: Scope, table: OrgTable, where?: SQL): Promise<Values[]> {
  return scope.db
    .select()
    .from(table)
    .where(and(own(scope, table), where));
}

function selectLatest<T extends OrgTable>(
  scope: Scope,
  table: T,
  query: { where?: SQL; orderBy: SQL; limit: number },
): Promise<Row<T>[]>;
function selectLatest(
  scope: Scope,
  table: OrgTable,
  query: { where?: SQL; orderBy: SQL; limit: number },
): Promise<Values[]> {
  return scope.db
    .select()
    .from(table)
    .where(and(own(scope, table), query.where))
    .orderBy(query.orderBy)
    .limit(query.limit);
}

function insertRows<T extends OrgTable>(scope: Scope, table: T, rows: ScopedInsert<T>[]): Promise<Row<T>[]>;
async function insertRows(scope: Scope, table: OrgTable, rows: object[]): Promise<Values[]> {
  if (rows.length === 0) return [];
  const values = rows.map((row) => ({ ...withoutManaged(row), organisationId: scope.organisationId }));
  return scope.db.insert(table).values(values).returning();
}

function updateRow<T extends OrgTable>(
  scope: Scope,
  table: T,
  change: { id: string; patch: ScopedPatch<T> },
): Promise<Row<T>[]>;
function updateRow(scope: Scope, table: OrgTable, change: { id: string; patch: object }): Promise<Values[]> {
  return scope.db
    .update(table)
    .set(withoutManaged(change.patch))
    .where(own(scope, table, change.id))
    .returning();
}

/** Rows to upsert may carry their own `id`, so the caller can link rows before they are written. */
export type ScopedUpsert<T extends OrgTable> = ScopedInsert<T> & { id?: string };
/** The SET of `ON CONFLICT DO UPDATE`: column → expression, usually `excluded(column)`. */
export type ScopedConflictSet<T extends OrgTable> = Partial<Record<keyof ScopedInsert<T>, SQL>>;

/** In `ON CONFLICT DO UPDATE`, the value the insert proposed for `column` (Postgres `excluded.<column>`). */
export const excluded = (column: PgColumn): SQL => sql.raw(`excluded."${toSnakeCase(column.name)}"`);

interface Upsert<T extends OrgTable> {
  rows: ScopedUpsert<T>[];
  /** The unique columns that identify an existing row. */
  target: PgColumn[];
  set: ScopedConflictSet<T>;
}

function upsertRows<T extends OrgTable>(scope: Scope, table: T, spec: Upsert<T>): Promise<Row<T>[]>;
async function upsertRows(
  scope: Scope,
  table: OrgTable,
  spec: { rows: object[]; target: PgColumn[]; set: Record<string, SQL | undefined> },
): Promise<Values[]> {
  if (spec.rows.length === 0) return [];
  const values = spec.rows.map((row) => ({
    ...withoutManaged(row),
    ...('id' in row ? { id: row.id } : {}),
    organisationId: scope.organisationId,
  }));
  return scope.db
    .insert(table)
    .values(values)
    .onConflictDoUpdate({
      target: spec.target,
      set: withoutManaged(spec.set),
      // A conflicting row of another organisation is never updated.
      setWhere: eq(table.organisationId, scope.organisationId),
    })
    .returning();
}

function updateWhere<T extends OrgTable>(
  scope: Scope,
  table: T,
  change: { where: SQL | undefined; patch: ScopedPatch<T> },
): Promise<Row<T>[]>;
function updateWhere(
  scope: Scope,
  table: OrgTable,
  change: { where: SQL | undefined; patch: object },
): Promise<Values[]> {
  return scope.db
    .update(table)
    .set(withoutManaged(change.patch))
    .where(and(own(scope, table), change.where))
    .returning();
}

async function removeWhere(scope: Scope, table: OrgTable, where: SQL | undefined): Promise<number> {
  const deleted = await scope.db
    .delete(table)
    .where(and(own(scope, table), where))
    .returning({ id: table.id });
  return deleted.length;
}

async function removeRow(scope: Scope, table: OrgTable, id: string): Promise<number> {
  const deleted = await scope.db
    .delete(table)
    .where(own(scope, table, id))
    .returning({ id: table.id });
  return deleted.length;
}

/** Throws unless every id is a person in this organisation. */
async function assertOwnPeople(db: Database, scope: Scope, personIds: string[]): Promise<void> {
  const ids = [...new Set(personIds)];
  const owned = await db
    .select({ id: people.id })
    .from(people)
    .where(and(eq(people.organisationId, scope.organisationId), inArray(people.id, ids)));
  if (owned.length !== ids.length) throw new Error('Snapshot rows name people from another organisation');
}

/**
 * Inserts or replaces snapshot rows on `(person_id, date)` in one transaction, so a re-run never duplicates.
 * Every person must belong to this organisation, and a conflicting row is only replaced when it is ours.
 */
async function upsertSnapshotRows(
  scope: Scope,
  rows: ScopedInsert<typeof dailySnapshots>[],
): Promise<number> {
  if (rows.length === 0) return 0;
  return scope.db.transaction(async (tx) => {
    await assertOwnPeople(
      tx,
      scope,
      rows.map((r) => r.personId),
    );
    const written = await tx
      .insert(dailySnapshots)
      .values(rows.map((row) => ({ ...row, organisationId: scope.organisationId })))
      .onConflictDoUpdate({
        target: [dailySnapshots.personId, dailySnapshots.date],
        set: {
          available: sql`excluded.available`,
          load: sql`excluded.load`,
          leave: sql`excluded.leave`,
          isOverloaded: sql`excluded.is_overloaded`,
          items: sql`excluded.items`,
          updatedAt: sql`now()`,
        },
        setWhere: eq(dailySnapshots.organisationId, scope.organisationId),
      })
      .returning({ id: dailySnapshots.id });
    return written.length;
  });
}

/**
 * The only way to read or write organisation data. Every query it builds filters (or sets) `organisation_id`,
 * so an unscoped query cannot be written through it. Pass `db` in tests; the app uses its default client.
 */
export function scoped(orgId: string, db: Database = getDb()) {
  const scope: Scope = { db, organisationId: orgIdSchema.parse(orgId) };
  return {
    /** The organisation's rows of `table`, narrowed further by `where` when given. */
    select: <T extends OrgTable>(table: T, where?: SQL) => selectRows(scope, table, where),
    /** The first `limit` of the organisation's rows matching `where`, in `orderBy` order (e.g. newest first). */
    selectLatest: <T extends OrgTable>(table: T, query: { where?: SQL; orderBy: SQL; limit: number }) =>
      selectLatest(scope, table, query),
    /** Inserts rows owned by this organisation; any `organisationId` the caller passes is replaced. */
    insert: <T extends OrgTable>(table: T, rows: ScopedInsert<T>[]) => insertRows(scope, table, rows),
    /** Updates one row by id within this organisation; returns the updated rows (empty when none matched). */
    update: <T extends OrgTable>(table: T, id: string, patch: ScopedPatch<T>) =>
      updateRow(scope, table, { id, patch }),
    /** Deletes one row by id within this organisation; returns the number of rows deleted (0 or 1). */
    remove: (table: OrgTable, id: string) => removeRow(scope, table, id),
    /**
     * Inserts rows owned by this organisation in one statement; a row conflicting on `target` is updated
     * with `set` instead, but only when it is this organisation's. Returns the inserted and updated rows.
     */
    upsert: <T extends OrgTable>(table: T, spec: Upsert<T>) => upsertRows(scope, table, spec),
    /** Updates every row of this organisation matching `where` in one statement; returns them. */
    updateWhere: <T extends OrgTable>(table: T, where: SQL | undefined, patch: ScopedPatch<T>) =>
      updateWhere(scope, table, { where, patch }),
    /** Deletes every row of this organisation matching `where`; returns the number deleted. */
    removeWhere: (table: OrgTable, where: SQL | undefined) => removeWhere(scope, table, where),
    /** Upserts daily snapshots on `(person_id, date)` in a transaction; returns the number of rows written. */
    upsertSnapshots: (rows: ScopedInsert<typeof dailySnapshots>[]) => upsertSnapshotRows(scope, rows),
  };
}

export type Scoped = ReturnType<typeof scoped>;
