import { Skeleton } from '@/components/ui/skeleton';

const LOADING_LABEL = 'Loading…';

/** Shown while Work items is prefetched on the server. */
export default function WorkItemsLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">{LOADING_LABEL}</span>
      <Skeleton className="h-10 w-56 rounded-pill bg-muted" />
      <Skeleton className="h-96 w-full rounded-card bg-muted" />
    </div>
  );
}
