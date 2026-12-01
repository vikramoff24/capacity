'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { MockBanner } from './mock-banner';

/**
 * Mock mode only (loaded lazily by `<MockProvider>`): starts the MSW worker and renders the children, with the
 * "Mock data" pill, only once it runs, so no request slips past the chosen scenario.
 */
export function MockWorkerGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Imported here, not at the top: the worker module can only load in a browser, never during server rendering.
    void import('@/mocks/browser')
      .then(({ startMockWorker }) => startMockWorker())
      .then(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!ready) return null;
  return (
    <>
      {children}
      <MockBanner />
    </>
  );
}
