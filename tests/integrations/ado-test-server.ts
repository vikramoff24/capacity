import { setupServer } from 'msw/node';

import { type AdoScenario, createAzureDevOpsHandlers } from '@/mocks/azure-devops/handlers';
import { createAzureDevOpsStore } from '@/mocks/azure-devops/state';

/**
 * The simulated Azure DevOps REST API for a test file: an MSW server over a fresh November store, a scenario
 * the test can switch, and every request it received (cloned, so bodies can be read).
 */
export function createAdoTestServer() {
  const state = { scenario: 'ado-ok' as AdoScenario };
  const store = createAzureDevOpsStore();
  const server = setupServer(...createAzureDevOpsHandlers(store, () => state.scenario));
  const requests: Request[] = [];
  server.events.on('request:start', ({ request }) => {
    requests.push(request.clone());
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
    reset: () => {
      requests.length = 0;
      state.scenario = 'ado-ok';
      store.reset();
      server.resetHandlers();
    },
  };
}
