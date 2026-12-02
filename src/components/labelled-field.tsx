'use client';

import { cloneElement, type ReactElement, useId } from 'react';

import { cn } from '@/lib/cn';

interface FieldProps {
  label: string;
  /** The field's validation message, shown under it and linked with `aria-describedby`. */
  error?: string;
  /** A hint under the field (scope, format …). */
  hint?: string;
  /** `hero` on the inverse cards (muted label colour). */
  tone?: 'card' | 'hero';
  className?: string;
  /** One input, select or textarea; it gets the id, `aria-invalid` and `aria-describedby`. */
  children: ReactElement<{ id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
}

/** A labelled form control with its hint and error (react-hook-form forms use it for every field). */
export function Field({ label, error, hint, tone = 'card', className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const muted = tone === 'hero' ? 'text-hero-muted' : 'text-muted-foreground';

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('text-[11px]', muted)}>
        {label}
      </label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && (
        <p id={hintId} className={cn('text-[11px] leading-normal', muted)}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-over">
          {error}
        </p>
      )}
    </div>
  );
}

/** Classes for a text, date or select control on a card or on the inverse (hero) card. */
export const controlClass = (tone: 'card' | 'hero' = 'card') =>
  cn(
    'h-11 w-full rounded-control border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
    tone === 'hero'
      ? 'border-hero-muted/50 bg-transparent text-hero-foreground [color-scheme:dark] dark:[color-scheme:light]'
      : 'border-border bg-card text-foreground',
  );
