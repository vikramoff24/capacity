import { cva } from 'class-variance-authority';

import type { ChipTone, DayChip as DayChipData } from '../utils/timeline-display';

/** Canvas colours: assigned yellow, over 100% orange, leave ink, holiday quiet, free dashed. */
const toneClasses: Record<ChipTone, string> = {
  assigned: 'bg-brand text-brand-foreground',
  over: 'bg-over text-brand-foreground',
  leave: 'bg-foreground text-background',
  holiday: 'bg-muted text-foreground',
  free: 'border border-dashed border-muted-foreground text-muted-foreground',
};

const chipVariants = cva(
  'max-w-full self-start truncate rounded-pill px-1.5 py-0.5 text-xs font-medium whitespace-nowrap max-app:hidden',
  { variants: { tone: toneClasses } },
);

const dotVariants = cva('size-2.5 self-center rounded-full app:hidden', { variants: { tone: toneClasses } });

const swatchVariants = cva('inline-block size-2.5 rounded-sm', { variants: { tone: toneClasses } });

/**
 * The chip inside a grid cell. It never overflows its cell: the label truncates on desktop, and on phones it
 * is a coloured dot (canvas "Timeline — mobile"); the cell's accessible name carries the words either way.
 */
export function DayChip({ chip }: { chip: DayChipData }) {
  return (
    <>
      <span aria-hidden="true" className={chipVariants({ tone: chip.tone })}>
        {chip.label}
      </span>
      <span aria-hidden="true" className={dotVariants({ tone: chip.tone })} />
    </>
  );
}

/** A legend swatch in a chip colour. */
export function LegendSwatch({ tone }: { tone: ChipTone }) {
  return <span aria-hidden="true" className={swatchVariants({ tone })} />;
}
