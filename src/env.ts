import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

const TOKEN_KEY_BYTES = 32;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const isBase64Key = (value: string): boolean => Buffer.from(value, 'base64').length === TOKEN_KEY_BYTES;

/**
 * Every environment variable, validated with zod (see .env.example). The app refuses to start with a clear
 * message when one is missing or malformed. `SKIP_ENV_VALIDATION=1` skips this in tests, lint and CI builds.
 * Only `NEXT_PUBLIC_*` values reach the browser; secrets stay in `server`.
 */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    CLERK_SECRET_KEY: z.string().startsWith('sk_'),
    CLERK_TEST_USER_EMAIL: z.email().optional(),
    CLERK_TEST_USER_PASSWORD: z.string().optional(),
    CRON_SECRET: z.string().min(16),
    TOKEN_ENCRYPTION_KEY: z.string().refine(isBase64Key, `Must be ${TOKEN_KEY_BYTES} bytes, base64-encoded`),
    APP_TODAY: z.string().regex(ISO_DATE, 'Must be YYYY-MM-DD').optional(),
    APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  },
  client: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().startsWith('pk_'),
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: z.string().startsWith('/').default('/sign-in'),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL,
  },
  skipValidation: Boolean(process.env.SKIP_ENV_VALIDATION),
  emptyStringAsUndefined: true,
});
