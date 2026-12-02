'use client';

import type { KeyboardEvent } from 'react';

import { cva } from 'class-variance-authority';

import { cn } from '@/lib/cn';

const pillVariants = cva(
  'inline-flex min-h-11 items-center justify-center rounded-pill px-4 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
  {
    variants: {
      tone: { card: '', hero: '' },
      selected: { true: '', false: '' },
    },
    compoundVariants: [
      { tone: 'card', selected: true, className: 'bg-foreground text-background' },
      { tone: 'card', selected: false, className: 'text-foreground hover:bg-muted' },
      { tone: 'hero', selected: true, className: 'border border-brand bg-brand text-brand-foreground' },
      { tone: 'hero', selected: false, className: 'border border-hero-muted/50 text-hero-foreground' },
    ],
    defaultVariants: { tone: 'card', selected: false },
  },
);

export interface Choice<V extends string> {
  value: V;
  label: string;
}

interface ChoicePillsProps<V extends string> {
  /** Names the group for screen readers. */
  label: string;
  choices: readonly Choice<V>[];
  value: V;
  onChange: (value: V) => void;
  /** `hero` on the inverse (dark in light mode) cards. */
  tone?: 'card' | 'hero';
  className?: string;
}

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'ArrowUp']);

/**
 * A single choice shown as pills (canvas: leave type, status, report period): a radio group of real buttons,
 * arrow keys move the choice. Every pill is at least 44px tall.
 */
export function ChoicePills<V extends string>({
  label,
  choices,
  value,
  onChange,
  tone = 'card',
  className,
}: ChoicePillsProps<V>) {
  const move = (event: KeyboardEvent, index: number) => {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREVIOUS_KEYS.has(event.key) ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = choices[(index + step + choices.length) % choices.length];
    if (next) onChange(next.value);
  };

  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
      {choices.map((choice, index) => {
        const selected = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(choice.value)}
            onKeyDown={(event) => move(event, index)}
            className={pillVariants({ tone, selected })}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}
