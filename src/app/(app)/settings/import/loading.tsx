import { Skeleton } from '@/components/ui/skeleton';

const LOADING_LABEL = 'Loading…';

/** Shown while the Import page loads. */
export default function ImportLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{LOADING_LABEL}</span>
      <Skeleton className="h-80 max-w-2xl rounded-card bg-muted" />
    </div>
  );
}
