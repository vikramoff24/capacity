import { setupWorker } from 'msw/browser';

import { logger } from '@/lib/logger';

import { createHandlers } from './handlers';

/**
 * MSW in the browser (mock mode only; `<MockProvider>` imports this lazily, so live bundles never contain it).
 * With the `default` scenario requests pass through to the dev server's in-memory database, so writes show up;
 * the other scenarios (`empty`, `error`, `slow`) are answered here.
 */
export const worker = setupWorker(...createHandlers({ seeded: 'passthrough' }));

let started: Promise<void> | undefined;

async function start(): Promise<void> {
  try {
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  } catch (error) {
    logger.error('mock.worker.failed', { error });
  }
}

/**
 * Starts the worker once (React may run the starting effect twice). A failure is logged, not thrown: the
 * in-memory server still answers, only the scenarios are lost.
 */
export function startMockWorker(): Promise<void> {
  started ??= start();
  return started;
}
