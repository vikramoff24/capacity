/**
 * Renders a screen the way the app does: inside a QueryClientProvider and the nuqs test adapter, with
 * `GET /api/v1/<view>` served by MSW (from `build*View(teamDataFromInput(nov2026, …))` in each test).
 * Motion is reduced so counters and bars show their final values at once.
 */
import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, render } from '@testing-library/react';
import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { beforeEach } from 'vitest';

import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';
import { teamDataFromInput } from '@/lib/team-data';
import { server } from '@/mocks/node';

import { nov2026 } from '../fixtures/nov-2026';
import { setMediaQuery } from './dom-setup';

export const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
export const novemberData = teamDataFromInput(nov2026, TEAM);

/* The shared MSW server (vitest.setup.ts) answers; `serveView` overrides one route for the test. */
beforeEach(() => setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true));
/* Screens load lazily (next/dynamic): give the first `findBy` room when the whole suite runs at once. */
configure({ asyncUtilTimeout: 5_000 });

export type Answer = JsonBodyType | 'error' | 'loading' | ((url: URL) => JsonBodyType);

/** Serves `GET /api/v1/<view>` with `answer` (a body, a function of the URL, an error or never). */
export function serveView(view: string, answer: Answer): void {
  server.use(
    http.get(`*/api/v1/${view}`, async ({ request }) => {
      if (answer === 'loading') await delay('infinite');
      if (answer === 'error') {
        return HttpResponse.json({ error: { code: 'UNEXPECTED', message: 'Boom' } }, { status: 500 });
      }
      return HttpResponse.json(typeof answer === 'function' ? answer(new URL(request.url)) : answer);
    }),
  );
}

/** Renders `ui` with a fresh query client and the URL's `searchParams`. */
export function renderScreen(ui: ReactElement, searchParams = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    client,
    ...render(
      <NuqsTestingAdapter searchParams={searchParams} hasMemory>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </NuqsTestingAdapter>,
    ),
  };
}
