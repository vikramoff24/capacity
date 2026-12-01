import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

/** Business logic must stay fully tested (docs/react-coding-standards.md § 10). */
const CORE_COVERAGE = { lines: 95, branches: 95 };

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    env: { SKIP_ENV_VALIDATION: '1' },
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
