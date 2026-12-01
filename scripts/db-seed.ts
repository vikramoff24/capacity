/**
 * `pnpm db:seed`: writes the November 2026 demo data (organisation "Vidal International", team "Frontend",
 * lead Vikram) into the database at `DATABASE_URL` (read from `.env.local` when present). Run
 * `pnpm db:migrate` first. Running it again leaves an already-seeded organisation alone.
 */
import { existsSync } from 'node:fs';

const ENV_FILE = '.env.local';

async function main(): Promise<void> {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  // Imported after the env file is loaded, because the env module reads process.env when it loads.
  const [{ getDb }, { seedNovember }, { logger }] = await Promise.all([
    import('@/db/client'),
    import('@/db/seed'),
    import('@/lib/logger'),
  ]);
  const result = await seedNovember(getDb());
  logger.info(result.created ? 'seed.created' : 'seed.already_present', { ...result });
  process.exit(0);
}

void main().catch(async (error: unknown) => {
  const { logger } = await import('@/lib/logger');
  logger.error('seed.failed', { error });
  process.exit(1);
});
