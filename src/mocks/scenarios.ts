import { z } from 'zod';

/**
 * MSW scenarios for the UI states the in-memory data can't produce (plan, Task 11): `default` (the seeded data;
 * in the browser the request goes through to the in-memory server), `empty` (a team with no people or work
 * items), `error` (every read route answers 500 `UNEXPECTED`) and `slow` (answers after `MOCK_SLOW_DELAY_MS`).
 * The scenario comes from `NEXT_PUBLIC_MOCK_SCENARIO` or, at runtime, `localStorage['cp-mock-scenario']`
 * (the mock banner's menu), which wins.
 */
export const MOCK_SCENARIOS = ['default', 'empty', 'error', 'slow'] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export const MOCK_SLOW_DELAY_MS = 2_000;
export const MOCK_SCENARIO_STORAGE_KEY = 'cp-mock-scenario';

const scenarioSchema = z.enum(MOCK_SCENARIOS);

/** The scenario chosen in this process; localStorage, where there is one, still wins. */
let chosen: MockScenario | undefined;

const parse = (value: unknown): MockScenario | undefined => {
  const parsed = scenarioSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
};

/** Runs `apply` on localStorage; nothing happens without a window or when storage is blocked (private windows). */
function withStorage<T>(apply: (storage: Storage) => T): T | undefined {
  try {
    return typeof window === 'undefined' ? undefined : apply(window.localStorage);
  } catch {
    return undefined;
  }
}

export function getMockScenario(): MockScenario {
  const stored = withStorage((s) => s.getItem(MOCK_SCENARIO_STORAGE_KEY));
  // Written out in full so Next.js inlines it in browser bundles.
  return parse(stored) ?? chosen ?? parse(process.env.NEXT_PUBLIC_MOCK_SCENARIO) ?? 'default';
}

export function setMockScenario(scenario: MockScenario): void {
  chosen = scenario;
  withStorage((s) => s.setItem(MOCK_SCENARIO_STORAGE_KEY, scenario));
}

/** Back to the env var's scenario (the test setup calls it after each test). */
export function resetMockScenario(): void {
  chosen = undefined;
  withStorage((s) => s.removeItem(MOCK_SCENARIO_STORAGE_KEY));
}
