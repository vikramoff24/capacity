import { type Database, getDb } from '@/db/client';
import { env } from '@/env';
import { isMockMode, MOCK_CRON_SECRET } from '@/mocks/mode';

/**
 * What a cron route needs: the database and the secret to check. Cron routes don't call `requireOrg()`, so in
 * mock mode this makes sure the in-memory database is ready, and falls back to `MOCK_CRON_SECRET`.
 */
export async function cronContext(): Promise<{ db: Database; secret: string | undefined }> {
  if (!isMockMode()) return { db: getDb(), secret: env.CRON_SECRET };
  const { ensureMockDb } = await import('@/mocks/mock-db');
  await ensureMockDb();
  return { db: getDb(), secret: env.CRON_SECRET ?? MOCK_CRON_SECRET };
}
