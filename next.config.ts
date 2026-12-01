import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The repo can sit inside a folder with another lockfile; pin the tracing root to this project.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
