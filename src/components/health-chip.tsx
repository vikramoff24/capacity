import { cva } from 'class-variance-authority';

import { cn } from '@/lib/cn';
import { HEALTH_LABEL, type HealthLike, type HealthTone, healthTone } from '@/lib/health-display';

/** Canvas colours: overdue yellow, at risk ink, overloaded orange, on track quiet, no dates dashed. */
export const healthChipVariants = cva(
  'inline-flex shrink-0 items-center rounded-pill px-2.5 py-0.5 text-xs whitespace-nowrap',
  {
    variants: {
      tone: {
        overdue: 'bg-brand text-brand-foreground',
        at_risk: 'bg-foreground text-background',
        overloaded: 'bg-over text-brand-foreground',
        on_track: 'bg-muted text-foreground',
        no_dates: 'border border-dashed border-muted-foreground text-muted-foreground',
      } satisfies Record<HealthTone, string>,
    },
  },
);

/** A work item's health as a pill: always a word, never colour alone. */
export function HealthChip({ item, className }: { item: HealthLike; className?: string }) {
  const tone = healthTone(item);
  return <span className={cn(healthChipVariants({ tone }), className)}>{HEALTH_LABEL[tone]}</span>;
}
