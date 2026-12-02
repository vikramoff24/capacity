import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { join } from 'node:path';

import { type Database, DB_CASING, setMockDb } from '@/db/client';
import * as schema from '@/db/schema';
import { seedNovember } from '@/db/seed';
import { seedMockAdoConnection } from '@/integrations/azure-devops/mock-connection';
import { logger } from '@/lib/logger';

/**
 * Mock mode's database (plan, Task 11): an in-memory Postgres (PGlite) with every migration applied, seeded with
 * the November 2026 fixture (organisation "Vidal International", team "Frontend", lead Vikram) and a connected
 * simulated Azure DevOps. One per server process, kept on `globalThis` so hot reloads and the dev server's
 * separate bundles share it. Writes last until the server restarts or `POST /api/dev/reset`.
 * Only imported (dynamically) in mock mode, so live builds never load PGlite.
 */
export interface MockSeed {
  orgId: string;
  teamId: string;
}

const READY_KEY = Symbol.for('capacity-planner.mock-db-ready');
const MIGRATIONS_FOLDER = join(process.cwd(), 'drizzle');

interface MockInstance {
  seed: MockSeed;
  db: Database;
  close: () => Promise<void>;
}

async function createMockDb(): Promise<MockInstance> {
  const client = new PGlite();
  const db = drizzle({ client, schema, casing: DB_CASING });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  const { orgId, teamId } = await seedNovember(db);
  await seedMockAdoConnection(db, { orgId, teamId });
  logger.info('mock.db.ready', { orgId, teamId });
  return { seed: { orgId, teamId }, db, close: () => client.close() };
}

const current = (): Promise<MockInstance> | undefined => Reflect.get(globalThis, READY_KEY);

function start(): Promise<MockInstance> {
  // Only the instance that is still current becomes `getDb()`'s database: a slower, superseded start (a reset
  // during the first start) must never replace the newer one.
  const pending: Promise<MockInstance> = createMockDb().then((instance) => {
    if (current() === pending) setMockDb(instance.db);
    return instance;
  });
  Reflect.set(globalThis, READY_KEY, pending);
  // A failed start is forgotten, so the next request tries again.
  pending.catch(() => {
    if (current() === pending) Reflect.set(globalThis, READY_KEY, undefined);
  });
  return pending;
}

/** The seeded in-memory database, created, migrated and seeded on first use. */
export async function ensureMockDb(): Promise<MockSeed> {
  return (await (current() ?? start())).seed;
}

/** Replaces the database with a freshly seeded one (`POST /api/dev/reset`). */
export async function resetMockDb(): Promise<MockSeed> {
  const previous = current();
  const next = await start();
  await previous?.then(
    (instance) => instance.close(),
    () => undefined,
  );
  return next.seed;
}
