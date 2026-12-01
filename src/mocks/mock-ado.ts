import type { AdoScenario } from './azure-devops/handlers';
import { type AzureDevOpsStore, createAzureDevOpsStore } from './azure-devops/state';

/**
 * The simulated Azure DevOps of this process: its store of November Tasks and its scenario. Kept on
 * `globalThis`, so the MSW server (started from instrumentation) and the dev routes that edit tickets share it
 * even though the dev server bundles them separately.
 */
export interface MockAdo {
  store: AzureDevOpsStore;
  scenario: AdoScenario;
}

const MOCK_ADO_KEY = Symbol.for('capacity-planner.mock-ado');

export function getMockAdo(): MockAdo {
  const existing: MockAdo | undefined = Reflect.get(globalThis, MOCK_ADO_KEY);
  if (existing) return existing;
  const created: MockAdo = { store: createAzureDevOpsStore(), scenario: 'ado-ok' };
  Reflect.set(globalThis, MOCK_ADO_KEY, created);
  return created;
}

/** Back to the seeded tickets and `ado-ok` (`POST /api/dev/reset`). */
export function resetMockAdo(): void {
  const ado = getMockAdo();
  ado.store.reset();
  ado.scenario = 'ado-ok';
}
