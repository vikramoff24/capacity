/**
 * Runs before every test file (plan, Task 11): one shared MSW server (`src/mocks/node.ts`) answers the read API
 * from the November fixture and simulates Azure DevOps, and any request it doesn't handle fails the test, so no
 * test reaches the network. A test file adds or overrides handlers with `server.use(...)`; they are dropped
 * after each test, together with any scenario the test chose. Never start a second `setupServer` in a test file:
 * two servers patch the same Node globals and the shared one would answer (or reject) the other's requests.
 */
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from '@/mocks/node';
import { resetMockScenario } from '@/mocks/scenarios';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetMockScenario();
});
afterAll(() => server.close());
