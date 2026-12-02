import { beforeEach } from 'vitest';

import { type AdoScenario, createAzureDevOpsHandlers } from '@/mocks/azure-devops/handlers';
import { createAzureDevOpsStore } from '@/mocks/azure-devops/state';
import { server } from '@/mocks/node';

const ADO_HOST = 'dev.azure.com';

/**
 * The simulated Azure DevOps REST API for a test file, on the shared MSW server (`vitest.setup.ts` starts and
 * stops it; don't call `listen` or `close`): a fresh November store and a scenario the test can switch, put in
 * front of the shared handlers before each test, plus every Azure DevOps request received (cloned, so bodies
 * can be read). Call it at the top level of the test file.
 */
export function createAdoTestServer() {
  const state = { scenario: 'ado-ok' as AdoScenario };
  const store = createAzureDevOpsStore();
  const handlers = createAzureDevOpsHandlers(store, () => state.scenario);
  const requests: Request[] = [];

  // The shared setup drops runtime handlers after each test, so they are added again before each one.
  beforeEach(() => server.use(...handlers));
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).hostname === ADO_HOST) requests.push(request.clone());
  });

  return {
    server,
    store,
    requests,
    setScenario: (scenario: AdoScenario) => {
      state.scenario = scenario;
    },
    /** Requests whose path ends with `suffix` (e.g. `/workitemsbatch`). */
    requestsTo: (suffix: string) => requests.filter((r) => new URL(r.url).pathname.endsWith(suffix)),
    /** Back to `ado-ok`, the seeded tickets and no recorded requests (the shared setup resets the handlers). */
    reset: () => {
      requests.length = 0;
      state.scenario = 'ado-ok';
      store.reset();
    },
  };
}
