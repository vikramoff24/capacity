import type { NextConfig } from 'next';

// Validates every environment variable at build and start (set SKIP_ENV_VALIDATION=1 to skip).
import './src/env';

const nextConfig: NextConfig = {
  // The repo can sit inside a folder with another lockfile; pin the tracing root to this project.
  outputFileTracingRoot: __dirname,
  // Mock mode's in-memory Postgres loads its WebAssembly from its own package folder: never bundle it.
  serverExternalPackages: ['@electric-sql/pglite'],
  // Always defined at build time, so a live build inlines `'live'` and drops every mock-mode branch and import.
  env: { NEXT_PUBLIC_APP_MODE: process.env.NEXT_PUBLIC_APP_MODE ?? 'live' },
};

export default nextConfig;
