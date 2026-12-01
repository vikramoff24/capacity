/**
 * Shared setup for component tests. Each component test file starts with
 * `// @vitest-environment jsdom` and imports this module, so the node tests stay in node.
 */
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';

/** Media queries that currently match in the fake `window.matchMedia`. */
const matching = new Set<string>();
const listeners = new Set<() => void>();

/** Makes `window.matchMedia(query).matches` true (or false) and notifies subscribers. */
export function setMediaQuery(query: string, matches: boolean): void {
  if (matches) matching.add(query);
  else matching.delete(query);
  listeners.forEach((listener) => listener());
}

function fakeMatchMedia(query: string): MediaQueryList {
  return {
    media: query,
    get matches() {
      return matching.has(query);
    },
    onchange: null,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;
}

vi.stubGlobal('matchMedia', fakeMatchMedia);

/** jsdom has no ResizeObserver; Radix tooltips measure their trigger with one. */
class NoopResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
vi.stubGlobal('ResizeObserver', NoopResizeObserver);

afterEach(() => {
  cleanup();
  matching.clear();
});
