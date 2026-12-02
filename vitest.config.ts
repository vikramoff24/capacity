import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

/** Business logic must stay fully tested (docs/react-coding-standards.md § 10). */
const CORE_COVERAGE = { lines: 95, branches: 95 };

/**
 * Timing benchmarks run on their own (`pnpm test:bench`), never under coverage: v8 instrumentation
 * slows the engine ~10× and made the 50 ms budget fail at random in CI.
 */
const BENCH_FILES = 'tests/**/*.bench.test.ts';
const IS_BENCH_RUN = process.env.VITEST_BENCH === '1';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'node',
    include: IS_BENCH_RUN ? [BENCH_FILES] : ['tests/**/*.test.{ts,tsx}'],
    exclude: IS_BENCH_RUN ? ['node_modules/**'] : ['tests/e2e/**', 'node_modules/**', BENCH_FILES],
    env: { SKIP_ENV_VALIDATION: '1' },
    setupFiles: ['tests/setup/strip-git-env.ts', 'vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
      exclude: ['src/components/ui/**', '**/*.generated.ts'],
      reporter: ['text-summary', 'html', 'lcov'],
      thresholds: {
        'src/engine/**': CORE_COVERAGE,
        'src/import/**': CORE_COVERAGE,
      },
    },
  },
});
