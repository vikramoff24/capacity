import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '@/env';
import { isMockMode } from '@/mocks/mode';

import * as schema from './schema';

/** Drizzle maps camelCase properties to snake_case columns (engineering standards § 2). */
export const DB_CASING = 'snake_case';

/** Any Drizzle Postgres database with our schema: postgres-js in the app, PGlite in tests and mock mode. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let instance: Database | undefined;

/**
 * Mock mode's in-memory database lives on `globalThis`, so every bundle of the dev server (route handlers,
 * server actions, instrumentation) and every hot reload share one instance. `src/mocks/mock-db.ts` creates,
 * migrates and seeds it and registers it here; this module never imports PGlite, so live builds don't either.
 */
const MOCK_DB_KEY = Symbol.for('capacity-planner.mock-db');

export function setMockDb(db: Database | undefined): void {
  Reflect.set(globalThis, MOCK_DB_KEY, db);
}

function mockDb(): Database {
  const db: Database | undefined = Reflect.get(globalThis, MOCK_DB_KEY);
  if (!db) throw new Error('The mock database is not ready yet: await requireOrg() or ensureMockDb() first.');
  return db;
}

/**
 * The app's database client, created on first use from `DATABASE_URL`. In mock mode, the in-memory database
 * (ready once `requireOrg()` has resolved, which every route and action awaits first).
 */
export function getDb(): Database {
  if (isMockMode()) return mockDb();
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  instance ??= drizzle({ client: postgres(env.DATABASE_URL), schema, casing: DB_CASING });
  return instance;
}
