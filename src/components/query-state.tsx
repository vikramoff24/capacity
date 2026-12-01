'use client';

import type { ReactNode } from 'react';

import type { UseQueryResult } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

export const DEFAULT_QUERY_ERROR_MESSAGE = 'Couldn’t load this. Check your connection and try again.';
const LOADING_LABEL = 'Loading…';
const RETRY_LABEL = 'Retry';

interface QueryStateProps<T> {
  query: UseQueryResult<T, Error>;
  /** Shown when the query succeeded with no data (see `isEmpty`). */
  empty: ReactNode;
  /** Renders the data once it has loaded and is not empty. */
  children: (data: T) => ReactNode;
  /** Defaults to: null, undefined or an empty array. */
  isEmpty?: (data: T) => boolean;
  /** Replaces the default skeleton while loading. */
  skeleton?: ReactNode;
  /** What happened, in the screen's words (e.g. "Couldn’t load the overview."). */
  errorMessage?: string;
  className?: string;
}

const defaultIsEmpty = (data: unknown): boolean =>
  data === null || data === undefined || (Array.isArray(data) && data.length === 0);

/**
 * Renders every state of a query (docs/react-coding-standards.md): a skeleton while loading, an
 * error card with Retry on error, `empty` when there is no data, otherwise `children(data)`.
 */
export function QueryState<T>({
  query,
  empty,
  children,
  isEmpty = defaultIsEmpty,
  skeleton,
  errorMessage = DEFAULT_QUERY_ERROR_MESSAGE,
  className,
}: QueryStateProps<T>) {
  switch (query.status) {
    case 'pending':
      return (
        <div role="status" aria-live="polite" className={className}>
          <span className="sr-only">{LOADING_LABEL}</span>
          {skeleton ?? <Skeleton className="h-32 w-full rounded-card bg-muted" />}
        </div>
      );
    case 'error':
      return (
        <Card
          role="alert"
          className={cn('items-start gap-3 rounded-card border-0 p-card shadow-card', className)}
        >
          <p className="text-sm">{errorMessage}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-pill px-5"
            onClick={() => void query.refetch()}
          >
            {RETRY_LABEL}
          </Button>
        </Card>
      );
    case 'success':
      return isEmpty(query.data) ? empty : children(query.data);
  }
}
