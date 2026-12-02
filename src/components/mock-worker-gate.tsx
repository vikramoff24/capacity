'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { getMockScenario } from '@/mocks/scenarios';

import { MockBanner } from './mock-banner';

/**
 * Mock mode only (loaded lazily by `<MockProvider>`): starts the MSW worker and then shows the "Mock data" pill.
 * Pages render at once, from the data the server prefetched out of the in-memory database (as in live mode).
 * When a non-default scenario is chosen, every query is reset once the worker runs, so it is fetched again
 * through MSW and shows that scenario (error, empty, slow) instead of the prefetched data.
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
    return () => {
      active = false;
    };
  }, [queryClient]);

  return (
    <>
      {children}
      {ready && <MockBanner />}
    </>
  );
}
