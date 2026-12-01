import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '@/env';

import * as schema from './schema';

/** Drizzle maps camelCase properties to snake_case columns (engineering standards § 2). */
export const DB_CASING = 'snake_case';

/** Any Drizzle Postgres database with our schema: postgres-js in the app, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let instance: Database | undefined;

/** The app's database client, created on first use from `DATABASE_URL`. */
export function getDb(): Database {
  instance ??= drizzle({ client: postgres(env.DATABASE_URL), schema, casing: DB_CASING });
  return instance;
}
