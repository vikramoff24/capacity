'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { cubicBezier } from 'motion/react';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { DEFAULT_LOCALE } from '@/lib/format';
import { DURATION_COUNT_UP, EASE_COUNT_POINTS } from '@/lib/motion';

const easeCount = cubicBezier(...EASE_COUNT_POINTS);
/** How long after the count should have ended the final value is forced in. */
const SETTLE_GRACE_MS = 100;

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
    // A plain frame loop rather than motion's `animate`, which would pull the whole engine into first load.
    const start = from.current;
    const startedAt = performance.now();
    const finish = () => {
      cancelAnimationFrame(frame);
      from.current = value;
      setShown(value);
    };
    let frame = requestAnimationFrame(function tick(now: number) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / DURATION_COUNT_UP));
      from.current = start + (value - start) * easeCount(progress);
      setShown(from.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    // Browsers pause animation frames in hidden or occluded tabs, which left the number stuck mid-count (the
    // Timeline read "1.5 days" for 11). A timer still fires there, so the final value always lands.
    const settle = setTimeout(finish, DURATION_COUNT_UP + SETTLE_GRACE_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [value, reduced]);

  const text = (n: number) => `${formatter.format(n)}${suffix}`;

  if (reduced) return <span className={cn('tabular-nums', className)}>{text(value)}</span>;

  // Until hydration the server's markup can't know `prefers-reduced-motion`, so CSS covers it: under reduced
  // motion the counting copy is hidden and the final value (otherwise for screen readers only) is shown.
  return (
    <span className={cn('tabular-nums', className)}>
      <span aria-hidden="true" className="motion-reduce:hidden">
        {text(shown)}
      </span>
      <span className="sr-only motion-reduce:not-sr-only">{text(value)}</span>
    </span>
  );
}
