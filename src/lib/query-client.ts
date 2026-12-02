import { cache } from 'react';

import { defaultShouldDehydrateQuery, isServer, QueryClient } from '@tanstack/react-query';

import { HTTP_STATUS, RequestError } from './errors';

/** How long fetched data counts as fresh before react-query refetches it. */
export const QUERY_STALE_TIME_MS = 30_000;

/** A failed read is tried again once; the error card's Retry button is there for the rest. */
export const QUERY_MAX_RETRIES = 1;
const HTTP_SERVER_ERROR = 500;

/**
 * Retry only what may pass on a second try: a server error or a network failure, once. A request the server
 * refused (4xx: invalid, not found, signed out) fails at once, so the error card shows without a wait.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= QUERY_MAX_RETRIES) return false;
  return !(error instanceof RequestError) || HTTP_STATUS[error.code] >= HTTP_SERVER_ERROR;
}

/** Creates a QueryClient with the app's defaults (pending queries are dehydrated so streaming works). */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: QUERY_STALE_TIME_MS, retry: shouldRetryQuery },
      dehydrate: {
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
    },
  });
}

/** One QueryClient per server request, for prefetching in pages before `HydrationBoundary`. */
export const getServerQueryClient = cache(makeQueryClient);

let browserQueryClient: QueryClient | undefined;

/** A fresh client on the server; one shared client in the browser (survives suspense re-renders). */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
