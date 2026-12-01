'use client';

import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { logger } from '@/lib/logger';

const MESSAGE = 'Couldn’t load this page. Check your connection and try again.';
const RETRY_LABEL = 'Retry';

/** Route error boundary for the app's pages: says what happened and offers Retry (re-renders the segment). */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error('page.failed', { digest: error.digest, message: error.message });
  }, [error]);

  return (
    <Card role="alert" className="items-start gap-3 rounded-card border-0 p-card shadow-card">
      <p className="text-sm">{MESSAGE}</p>
      <Button type="button" variant="outline" className="h-11 rounded-pill px-5" onClick={reset}>
        {RETRY_LABEL}
      </Button>
    </Card>
  );
}
