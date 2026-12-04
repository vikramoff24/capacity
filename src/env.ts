import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

import { APP_MODES, assertModeAllowed } from './mocks/mode';
import { MOCK_SCENARIOS } from './mocks/scenarios';

const TOKEN_KEY_BYTES = 32;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const isBase64Key = (value: string): boolean => Buffer.from(value, 'base64').length === TOKEN_KEY_BYTES;

// Mock mode never runs in production, whatever else is set (checked even when validation is skipped).
assertModeAllowed({ mode: process.env.NEXT_PUBLIC_APP_MODE, appEnv: process.env.APP_ENV });

/** Mock mode needs none of the live services, so their settings are optional there (plan, Task 11). */
const IS_MOCK = process.env.NEXT_PUBLIC_APP_MODE === 'mock';
const liveOnly = <T extends z.ZodType>(schema: T) => (IS_MOCK ? schema.optional() : schema);

/**
 * Every environment variable, validated with zod (see .env.example). The app refuses to start with a clear
 * message when one is missing or malformed. `SKIP_ENV_VALIDATION=1` skips this in tests, lint and CI builds.
 * Only `NEXT_PUBLIC_*` values reach the browser; secrets stay in `server`.
 */
export const env = createEnv({
  server: {
    /** `production` on the production deployment; mock mode refuses to start there. */
    APP_ENV: z.string().optional(),
    DATABASE_URL: liveOnly(z.url()),
    CLERK_SECRET_KEY: liveOnly(z.string().startsWith('sk_')),
    CLERK_TEST_USER_EMAIL: z.email().optional(),
    CLERK_TEST_USER_PASSWORD: z.string().optional(),
    CRON_SECRET: liveOnly(z.string().min(16)),
    TOKEN_ENCRYPTION_KEY: liveOnly(
      z.string().refine(isBase64Key, `Must be ${TOKEN_KEY_BYTES} bytes, base64-encoded`),
    ),
    APP_TODAY: z.string().regex(ISO_DATE, 'Must be YYYY-MM-DD').optional(),
    APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  },
  client: {
    NEXT_PUBLIC_APP_MODE: z.enum(APP_MODES).default('live'),
    NEXT_PUBLIC_MOCK_SCENARIO: z.enum(MOCK_SCENARIOS).optional(),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: liveOnly(z.string().startsWith('pk_')),
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: z.string().startsWith('/').default('/sign-in'),
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: z.string().startsWith('/').default('/sign-up'),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_MODE: process.env.NEXT_PUBLIC_APP_MODE,
    NEXT_PUBLIC_MOCK_SCENARIO: process.env.NEXT_PUBLIC_MOCK_SCENARIO,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL,
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL,
  },
  skipValidation: Boolean(process.env.SKIP_ENV_VALIDATION),
  emptyStringAsUndefined: true,
});
