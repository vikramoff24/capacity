'use client';

import { cn } from '@/lib/cn';

/** Monday first, as the canvas shows the week (0 = Sunday … 6 = Saturday). */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export interface WorkingWeekPickerProps {
  value: readonly number[];
  onChange: (days: number[]) => void;
  label: string;
  days: readonly string[];
  dayNames: readonly string[];
}

/** Seven toggle buttons, Monday to Sunday; solid = a working day. */
export function WorkingWeekPicker({ value, onChange, label, days, dayNames }: WorkingWeekPickerProps) {
  const toggle = (day: number) =>
    onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b));

  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5"
    >
      {WEEK_ORDER.map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            title={dayNames[day]}
            onClick={() => toggle(day)}
            className={cn(
              'h-11 min-w-11 rounded-control border border-border text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'bg-foreground text-background' : 'text-muted-foreground',
            )}
          >
            {days[day]}
          </button>
        );
      })}
    </div>
  );
}
