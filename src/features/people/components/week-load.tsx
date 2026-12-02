import { cva } from 'class-variance-authority';

import { cn } from '@/lib/cn';
import { formatPercent, PERCENT } from '@/lib/format';

/** The bar's full width stands for 150% (canvas), so double-booking still shows as more than full time. */
const FULL_SCALE_RATIO = 1.5;
const OVER = 1;

const fillVariants = cva('block h-full w-(--fill) rounded-pill', {
  variants: { over: { true: 'bg-over', false: 'bg-brand' } },
});

/** This week's load ÷ available as a small bar and a percentage (the percentage carries the meaning). */
export function WeekLoad({ ratio, className }: { ratio: number; className?: string }) {
  const fill = Math.min(ratio / FULL_SCALE_RATIO, 1) * PERCENT;
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span aria-hidden="true" className="inline-block h-1.5 w-20 overflow-hidden rounded-pill bg-muted">
        <span className={fillVariants({ over: ratio > OVER })} style={{ '--fill': `${fill}%` }} />
      </span>
      <span className="tabular-nums">{formatPercent(ratio)}</span>
    </span>
  );
}
