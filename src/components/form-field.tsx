import { type ComponentProps, useId } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/cn';

interface FormFieldProps extends ComponentProps<'input'> {
  label: string;
  /** The validation message; marks the input invalid and is announced with it. */
  error?: string;
  hint?: string;
}

/** A labelled input with its hint and error wired up for screen readers (44px tall on phones). */
export function FormField({ label, error, hint, className, ...input }: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-11 rounded-control app:h-10"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-foreground">
          {error}
        </p>
      )}
    </div>
  );
}
