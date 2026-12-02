import { LeaveSkeleton } from '@/features/leave';

const LOADING_LABEL = 'Loading…';

/** Shown while the Leave view is prefetched on the server. */
export default function LeaveLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{LOADING_LABEL}</span>
      <LeaveSkeleton />
    </div>
  );
}
