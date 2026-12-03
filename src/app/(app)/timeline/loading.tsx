import { Skeleton } from '@/components/ui/skeleton';

const LOADING_LABEL = 'Loading…';

/** Shown while the Timeline's data is prefetched on the server. */
export default function TimelineLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-gap xl:flex-row">
      <span className="sr-only">{LOADING_LABEL}</span>
      <Skeleton className="h-16 rounded-card-mobile bg-muted xl:h-96 xl:w-56 xl:rounded-card" />
      <Skeleton className="h-96 flex-1 rounded-card-mobile bg-muted xl:rounded-card" />
      <Skeleton className="h-64 rounded-card-mobile bg-muted xl:h-96 xl:w-72 xl:rounded-card" />
    </div>
  );
}
