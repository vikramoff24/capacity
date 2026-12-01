import { OverviewSkeleton } from '@/features/overview';

const LOADING_LABEL = 'Loading…';

/** Shown while the Overview's data is prefetched on the server. */
export default function OverviewLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{LOADING_LABEL}</span>
      <OverviewSkeleton />
    </div>
  );
}
