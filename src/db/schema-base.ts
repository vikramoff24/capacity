import { sql } from 'drizzle-orm';
import { numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * The root table and the column helpers every other schema file uses. Part of the schema that
 * `src/db/schema.ts` re-exports; import tables from there.
 */

/** Effort and capacity in day units, half-days allowed (engineering standards § 2). */
export const dayUnits = () => numeric({ precision: 6, scale: 2, mode: 'number' });
export const emptyTextArray = () =>
  text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`);

export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const organisations = pgTable('organisations', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  clerkOrgId: text().notNull().unique('organisations_clerk_org_id_unique'),
  ...timestamps,
});

/** `id`, `organisation_id` (deleting an organisation deletes its rows) and timestamps. */
export const orgOwned = () => ({
  id: uuid().primaryKey().defaultRandom(),
  organisationId: uuid()
    .notNull()
    .references(() => organisations.id, { onDelete: 'cascade' }),
  ...timestamps,
});
