import { cache } from 'react';

import { defaultShouldDehydrateQuery, isServer, QueryClient } from '@tanstack/react-query';

/** How long fetched data counts as fresh before react-query refetches it. */
export const QUERY_STALE_TIME_MS = 30_000;

/** Creates a QueryClient with the app's defaults (pending queries are dehydrated so streaming works). */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: QUERY_STALE_TIME_MS },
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
