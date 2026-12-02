import { Skeleton } from '@/components/ui/skeleton';

const LOADING_LABEL = 'Loading…';

/** Shown while People is prefetched on the server. */
export default function PeopleLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">{LOADING_LABEL}</span>
      <Skeleton className="h-10 w-48 rounded-pill bg-muted" />
      <Skeleton className="h-96 w-full rounded-card bg-muted" />
    </div>
  );
}
