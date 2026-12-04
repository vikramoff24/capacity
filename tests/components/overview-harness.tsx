/**
 * Renders Overview panels the way the app does: inside a QueryClientProvider, reading `useOverview()`,
 * with `GET /api/v1/overview` served by MSW from the November fixture (or an empty team, an error, or
 * a request that never answers). Motion is reduced so counters show their final values at once.
 */
import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

import { buildOverviewView } from '@/features/overview';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';
import { setMediaQuery } from './dom-setup';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };

export const novemberData = teamDataFromInput(nov2026, TEAM);
export const novemberView = buildOverviewView(novemberData);
export const emptyView = buildOverviewView(
  teamDataFromInput({ ...nov2026, people: [], leaves: [], workItems: [], allocations: [] }, TEAM),
);

export type OverviewState = 'success' | 'empty' | 'error' | 'loading';

export const overviewServer = setupServer();
const server = overviewServer;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true));
afterEach(() => {
  server.resetHandlers();
  window.history.replaceState(null, '', '/');
});
afterAll(() => server.close());

function answer(state: OverviewState) {
  switch (state) {
    case 'success':
      return HttpResponse.json(novemberView);
    case 'empty':
      return HttpResponse.json(emptyView);
    case 'error':
      return HttpResponse.json({ error: { code: 'UNEXPECTED', message: 'Boom' } }, { status: 500 });
    case 'loading':
      return null;
  }
}

/** Serves the Overview in `state` and renders `ui` with a fresh query client. */
export function renderOverview(ui: ReactElement, state: OverviewState = 'success') {
  server.use(
    http.get('*/api/v1/overview', async ({ request }) => {
      if (state === 'loading') await delay('infinite');
      const week = new URL(request.url).searchParams.get('week');
      if (state === 'success' && week) {
        return HttpResponse.json(buildOverviewView(novemberData, { week }));
      }
      return answer(state) ?? HttpResponse.json(novemberView);
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
