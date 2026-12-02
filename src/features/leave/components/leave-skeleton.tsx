import { Skeleton } from '@/components/ui/skeleton';

/** The Leave screen's loading placeholder: the strip, the register and holidays, and the form. */
export function LeaveSkeleton() {
  return (
    <div className="flex flex-col gap-gap app:flex-row">
      <div className="flex flex-1 flex-col gap-gap">
        <Skeleton className="h-64 w-full rounded-card bg-muted" />
        <Skeleton className="h-56 w-full rounded-card bg-muted" />
      </div>
      <Skeleton className="h-130 w-full rounded-card bg-muted max-app:hidden app:w-80" />
    </div>
  );
}
