import { setupServer } from 'msw/node';

import { logger } from '@/lib/logger';

import { createAzureDevOpsHandlers } from './azure-devops/handlers';
import { createHandlers } from './handlers';
import { getMockAdo } from './mock-ado';

/**
 * MSW in Node (plan, Task 11): every `GET /api/v1/*` read route answered from the November fixture under the
 * current scenario, plus the simulated Azure DevOps REST API over this process's mock store.
 * - Tests: `vitest.setup.ts` starts it for every test file (`onUnhandledRequest: 'error'`), so no test reaches
 *   the network; a test file adds its own handlers with `server.use(...)`.
 * - Mock mode: `src/instrumentation.ts` calls `startMockServer()` in the dev server, so server-side calls to
 *   Azure DevOps (connection test, polling sync) reach the simulation instead of the internet.
 */
const ado = getMockAdo();

export const server = setupServer(
  ...createHandlers({ seeded: 'fixture' }),
  ...createAzureDevOpsHandlers(ado.store, () => ado.scenario),
);

const STARTED_KEY = Symbol.for('capacity-planner.mock-server-started');

/** Starts intercepting in the dev server, once per process (hot reloads re-run this module). */
export function startMockServer(): void {
  if (Reflect.get(globalThis, STARTED_KEY) === true) return;
  server.listen({ onUnhandledRequest: 'bypass' });
  Reflect.set(globalThis, STARTED_KEY, true);
  logger.info('mock.server.started', { simulates: ['/api/v1/*', 'dev.azure.com'] });
}
