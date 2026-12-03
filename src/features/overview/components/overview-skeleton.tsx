import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const CARDS = [
  { id: 'free', className: '' },
  { id: 'load', className: '' },
  { id: 'capacity', className: 'max-app:hidden' },
  { id: 'attention', className: 'app:row-span-2' },
  { id: 'away', className: 'max-app:hidden' },
  { id: 'week', className: 'max-app:hidden app:col-span-2' },
];

function Cards() {
  return (
    <div className="grid grid-cols-1 gap-gap app:grid-cols-2 lg:grid-cols-4">
      {CARDS.map((card) => (
        <Skeleton
          key={card.id}
          className={cn('h-56 rounded-card-mobile bg-muted app:rounded-card', card.className)}
        />
      ))}
    </div>
  );
}

/** The Overview's shape while it loads: the greeting row (unless `cardsOnly`) and the bento cards. */
export function OverviewSkeleton({ cardsOnly = false }: { cardsOnly?: boolean }) {
  if (cardsOnly) return <Cards />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Skeleton className="h-10 w-72 rounded-pill bg-muted" />
        <Skeleton className="h-14 w-80 rounded-control bg-muted max-app:w-full" />
      </div>
      <Cards />
    </div>
  );
}
