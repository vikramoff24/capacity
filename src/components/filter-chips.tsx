'use client';

import { cva } from 'class-variance-authority';

import { cn } from '@/lib/cn';

const chipVariants = cva(
  'inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring app:min-h-9',
  {
    variants: {
      active: {
        true: 'border-foreground bg-foreground text-background',
        false: 'border-border bg-card text-foreground hover:bg-muted',
      },
    },
  },
);

export interface FilterChip<V extends string> {
  value: V;
  label: string;
  count?: number;
}

interface FilterChipsProps<V extends string> {
  /** Names the group for screen readers ("Filter people"). */
  label: string;
  chips: readonly FilterChip<V>[];
  value: V;
  onChange: (value: V) => void;
  className?: string;
}

/** A row of pill toggles with counts (canvas People and Work items filters); the active one is solid ink. */
export function FilterChips<V extends string>({
  label,
  chips,
  value,
  onChange,
  className,
}: FilterChipsProps<V>) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
      {chips.map((chip) => (
        <button
          key={chip.value}
          type="button"
          aria-pressed={chip.value === value}
          onClick={() => onChange(chip.value)}
          className={chipVariants({ active: chip.value === value })}
        >
          {chip.label}
          {chip.count !== undefined && (
            <>
              {' '}
              <span className="opacity-70">{chip.count}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
