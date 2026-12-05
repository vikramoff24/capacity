/**
 * Renders the Timeline, People and Work items screens the way the app does: inside a QueryClientProvider and
 * the nuqs testing adapter (URL state), with `GET /api/v1/{timeline,people,work-items}` served by MSW from the
 * November fixture through the real view builders. Item 98324 is an Azure DevOps Task (as in the seed); the
 * others are manual. Motion is reduced so counters show their final values at once.
 */
import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { beforeEach } from 'vitest';

import { buildPeopleView } from '@/features/people';
import { buildTimelineView } from '@/features/timeline';
import { buildWorkItemsView } from '@/features/work-items';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';
import { AppError, HTTP_STATUS } from '@/lib/errors';
import { teamDataFromInput } from '@/lib/team-data';
import { server } from '@/mocks/node';

import { nov2026 } from '../fixtures/nov-2026';
import { setMediaQuery } from './dom-setup';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const ADO_ITEMS = new Set(['98324']);
const SYNCED_MINUTES_AGO = 2;

const base = teamDataFromInput(nov2026, TEAM);
export const novemberData = {
  ...base,
  workItems: new Map(
    [...base.workItems].map(([id, meta]) => [
      id,
      ADO_ITEMS.has(id)
        ? {
            ...meta,
            source: 'azure_devops' as const,
            url: `https://dev.azure.com/example/Claims/_workitems/edit/${id}`,
            rawState: 'New',
          }
        : meta,
    ]),
  ),
};
const emptyData = teamDataFromInput(
  { ...nov2026, people: [], leaves: [], workItems: [], allocations: [] },
  TEAM,
);

export type ScreenState = 'success' | 'empty' | 'error';

/** The shared MSW server (vitest.setup.ts starts it and drops these handlers after each test). */
const screensServer = server;

beforeEach(() => setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, true));

const failure = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message } }, { status });

function answer(state: ScreenState, build: (data: typeof novemberData) => unknown) {
  if (state === 'error') return failure(HTTP_STATUS.UNEXPECTED, 'UNEXPECTED', 'Boom');
  try {
    return HttpResponse.json(build(state === 'empty' ? emptyData : novemberData) as object);
  } catch (error) {
    if (error instanceof AppError) return failure(HTTP_STATUS[error.code], error.code, error.message);
    throw error;
  }
}

function serve(state: ScreenState) {
  screensServer.use(
    http.get('*/api/v1/timeline', ({ request }) => {
      const params = new URL(request.url).searchParams;
      return answer(state, (data) =>
        buildTimelineView(data, {
          personId: params.get('person') ?? undefined,
          month: params.get('month') ?? undefined,
        }),
      );
    }),
    http.get('*/api/v1/people', () => answer(state, buildPeopleView)),
    http.get('*/api/v1/work-items', ({ request }) => {
      const tab = new URL(request.url).searchParams.get('tab') === 'backlog' ? 'backlog' : 'scheduled';
      return answer(state, (data) => buildWorkItemsView(data, tab, { syncedMinutesAgo: SYNCED_MINUTES_AGO }));
    }),
  );
}

export interface RenderScreenOptions {
  state?: ScreenState;
  /** The page's starting query string (`?person=aditiya&month=2026-11`). */
  searchParams?: string;
  onUrlUpdate?: OnUrlUpdateFunction;
  /** Per-test MSW overrides layered above the default screen handlers. */
  handlers?: RequestHandler[];
}

/** Serves the views in `state` and renders `ui` with a fresh query client and URL. */
export function renderScreen(
  ui: ReactElement,
  { state = 'success', searchParams = '', onUrlUpdate, handlers }: RenderScreenOptions = {},
) {
  serve(state);
  if (handlers?.length) screensServer.use(...handlers);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    client,
    ...render(
      <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </NuqsTestingAdapter>,
    ),
  };
}
