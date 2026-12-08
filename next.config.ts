import type { NextConfig } from 'next';

// Validates every environment variable at build and start (set SKIP_ENV_VALIDATION=1 to skip).
import './src/env';

const nextConfig: NextConfig = {
  // The repo can sit inside a folder with another lockfile; pin the tracing root to this project.
  outputFileTracingRoot: __dirname,
  // Mock mode's in-memory Postgres loads its WebAssembly from its own package folder: never bundle it.
  // The "Mock data" pill sits bottom-left; keep the dev tools button out of its way.
  devIndicators: { position: 'bottom-right' },
  serverExternalPackages: ['@electric-sql/pglite', 'exceljs'],
  // Imports upload files of up to 5 MB to a server action (the default limit is 1 MB); a little room for the form.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  // Always defined at build time, so a live build inlines `'live'` and drops every mock-mode branch and import.
  env: { NEXT_PUBLIC_APP_MODE: process.env.NEXT_PUBLIC_APP_MODE ?? 'live' },
};

export default nextConfig;
