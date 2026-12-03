'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { getMockScenario } from '@/mocks/scenarios';

import { MockBanner } from './mock-banner';

/**
 * Mock mode only (loaded lazily by `<MockProvider>`): starts the MSW worker and then shows the "Mock data" pill.
 * Pages render at once, from the data the server prefetched out of the in-memory database (as in live mode).
 * When a non-default scenario is chosen, every query is reset once the worker runs, so it is fetched again
 * through MSW and shows that scenario (error, empty, slow) instead of the prefetched data. A later server render
 * (a URL-state update, a refresh) hydrates the prefetched data again; such a query is reset too (QA-05), so a
 * scenario saved in localStorage holds on reload on every screen.
 */
export function MockWorkerGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Imported here, not at the top: the worker module can only load in a browser, never during server rendering.
    void import('@/mocks/browser')
      .then(({ startMockWorker }) => startMockWorker())
      .then(() => {
        if (!active) return;
        if (getMockScenario() !== 'default') void queryClient.resetQueries();
        setReady(true);
      });
    // Hydration adds a query with its data (a page segment that streams in later) or writes it with `setState`
    // (a later server render). A query a component adds has no data, and a reset writes none: no loop.
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      const hydrated =
        (event.type === 'added' || (event.type === 'updated' && event.action.type === 'setState')) &&
        event.query.state.data !== undefined;
      if (hydrated && getMockScenario() !== 'default') {
        // After the current render: the cache must not change while React is rendering the hydration.
        queueMicrotask(() => void queryClient.resetQueries({ queryKey: event.query.queryKey, exact: true }));
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [queryClient]);

  return (
    <>
      {children}
      {ready && <MockBanner />}
    </>
  );
}
