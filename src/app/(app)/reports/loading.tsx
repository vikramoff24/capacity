import { ReportsSkeleton } from '@/features/reports';

const LOADING_LABEL = 'Loading…';

/** Shown while the report is prefetched on the server. */
export default function ReportsLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{LOADING_LABEL}</span>
      <ReportsSkeleton />
    </div>
  );
}
