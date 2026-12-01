import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { resolve } from 'node:path';

import { type Database, DB_CASING } from '@/db/client';
import * as schema from '@/db/schema';

const MIGRATIONS_FOLDER = resolve(import.meta.dirname, '../../drizzle');

export interface TestDb {
  db: Database;
  close: () => Promise<void>;
}

export interface TestDbOptions {
  /** Called with every SQL statement the app runs (count queries for the no-N+1 tests). */
  onQuery?: (sql: string) => void;
}

/**
 * An in-memory Postgres (PGlite) with every generated migration applied. Reuse it in any test that needs a
 * database: `const { db, close } = await createTestDb();` in `beforeAll`, `await close()` in `afterAll`.
 */
export async function createTestDb({ onQuery }: TestDbOptions = {}): Promise<TestDb> {
  const client = new PGlite();
  const logger = onQuery ? { logQuery: (sql: string) => onQuery(sql) } : undefined;
  const db = drizzle({ client, schema, casing: DB_CASING, logger });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, close: () => client.close() };
}
