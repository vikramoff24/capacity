import { Skeleton } from '@/components/ui/skeleton';

const LOADING_LABEL = 'Loading…';

/** Shown while the Timeline's data is prefetched on the server. */
export default function TimelineLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-gap lg:flex-row">
      <span className="sr-only">{LOADING_LABEL}</span>
      <Skeleton className="h-16 rounded-card-mobile bg-muted lg:h-96 lg:w-56 lg:rounded-card" />
      <Skeleton className="h-96 flex-1 rounded-card-mobile bg-muted lg:rounded-card" />
      <Skeleton className="h-64 rounded-card-mobile bg-muted lg:h-96 lg:w-72 lg:rounded-card" />
    </div>
  );
}
