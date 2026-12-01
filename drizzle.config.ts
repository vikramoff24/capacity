import { defineConfig } from 'drizzle-kit';

/** `pnpm db:generate` writes forward-only SQL migrations to drizzle/; `pnpm db:migrate` applies them. */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  strict: true,
});
