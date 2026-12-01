'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { animate } from 'motion/react';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { DEFAULT_LOCALE } from '@/lib/format';
import { DURATION_COUNT_UP, EASE_COUNT_POINTS, toSeconds } from '@/lib/motion';

interface CountUpProps {
  value: number;
  /** Text after the number, e.g. "%" or " days". */
  suffix?: string;
  /** Maximum fraction digits shown (default 0). */
  decimals?: number;
  className?: string;
}

/**
 * A number that counts up from 0 (or from its previous value) to `value` (motion spec #2).
 * Under reduced motion it shows the final value immediately. Screen readers only get the final value.
 */
export function CountUp({ value, suffix = '', decimals = 0, className }: CountUpProps) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const formatter = useMemo(
    () => new Intl.NumberFormat(DEFAULT_LOCALE, { maximumFractionDigits: decimals }),
    [decimals],
  );

  useEffect(() => {
    if (reduced) return undefined;
    const controls = animate(from.current, value, {
      duration: toSeconds(DURATION_COUNT_UP),
      ease: EASE_COUNT_POINTS,
      onUpdate: (latest) => {
        from.current = latest;
        setShown(latest);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  const text = (n: number) => `${formatter.format(n)}${suffix}`;

  if (reduced) return <span className={cn('tabular-nums', className)}>{text(value)}</span>;

  return (
    <span className={cn('tabular-nums', className)}>
      <span aria-hidden="true">{text(shown)}</span>
      <span className="sr-only">{text(value)}</span>
    </span>
  );
}
