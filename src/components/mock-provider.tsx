'use client';

import { lazy, type ReactNode, Suspense } from 'react';

/**
 * Mock mode's worker gate, or `null` in live mode. The one place that reads `NEXT_PUBLIC_APP_MODE` instead of
 * calling `isMockMode()`: written out here, the build replaces it with `'live'` (next.config.ts) and drops the
 * whole branch, so live bundles load no MSW or banner code.
 */
const MockWorkerGate =
  process.env.NEXT_PUBLIC_APP_MODE === 'mock'
    ? lazy(() => import('./mock-worker-gate').then((m) => ({ default: m.MockWorkerGate })))
    : null;

/**
 * Starts the MSW worker and shows the "Mock data" pill in mock mode (plan, Task 11). Children always render
 * at once, so server rendering and prefetching work as in live mode.
 */
export function MockProvider({ children }: { children: ReactNode }) {
  if (!MockWorkerGate) return children;
  return (
    <Suspense fallback={null}>
      <MockWorkerGate>{children}</MockWorkerGate>
    </Suspense>
  );
}
