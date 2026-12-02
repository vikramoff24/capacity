import { Skeleton } from '@/components/ui/skeleton';

const TILES = ['t1', 't2', 't3', 't4', 't5'];

/** The Reports screen's loading placeholder: the tiles, the bars and the side cards. */
export function ReportsSkeleton() {
  return (
    <div className="flex flex-col gap-gap">
      <div className="grid grid-cols-2 gap-gap app:grid-cols-5">
        {TILES.map((t) => (
          <Skeleton key={t} className="h-28 rounded-[22px] bg-muted" />
        ))}
      </div>
      <div className="flex flex-col gap-gap app:flex-row">
        <Skeleton className="h-80 flex-1 rounded-card bg-muted" />
        <Skeleton className="h-80 rounded-card bg-muted app:w-85" />
      </div>
    </div>
  );
}
