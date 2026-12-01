import { and, eq, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { z } from 'zod';

import { type Database, getDb } from './client';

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

async function removeRow(scope: Scope, table: OrgTable, id: string): Promise<number> {
  const deleted = await scope.db
    .delete(table)
    .where(own(scope, table, id))
    .returning({ id: table.id });
  return deleted.length;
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
    /** Inserts rows owned by this organisation; any `organisationId` the caller passes is replaced. */
    insert: <T extends OrgTable>(table: T, rows: ScopedInsert<T>[]) => insertRows(scope, table, rows),
    /** Updates one row by id within this organisation; returns the updated rows (empty when none matched). */
    update: <T extends OrgTable>(table: T, id: string, patch: ScopedPatch<T>) =>
      updateRow(scope, table, { id, patch }),
    /** Deletes one row by id within this organisation; returns the number of rows deleted (0 or 1). */
    remove: (table: OrgTable, id: string) => removeRow(scope, table, id),
  };
}

export type Scoped = ReturnType<typeof scoped>;
