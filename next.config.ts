import type { NextConfig } from 'next';

// Validates every environment variable at build and start (set SKIP_ENV_VALIDATION=1 to skip).
import './src/env';

const nextConfig: NextConfig = {
  // The repo can sit inside a folder with another lockfile; pin the tracing root to this project.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
