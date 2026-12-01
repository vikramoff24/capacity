'use client';

import { motion } from 'motion/react';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { DURATION_BURST, EASE_OUT_POINTS, toSeconds } from '@/lib/motion';

interface ConfettiProps {
  /**
   * Falsy (incl. 0) renders nothing; each new truthy value (a counter, an id) plays the burst once.
   * Place inside a `relative` parent: the dots burst from its centre.
   */
  trigger: number | string | boolean | null | undefined;
  className?: string;
}

const DOT_COUNT = 8;
/** How far (px) the dots travel from the centre. */
const BURST_DISTANCE = 22;
const END_SCALE = 0.3;

const DOTS = Array.from({ length: DOT_COUNT }, (_, k) => {
  const angle = (k * 2 * Math.PI) / DOT_COUNT;
  return {
    id: k,
    x: Math.round(Math.cos(angle) * BURST_DISTANCE),
    y: Math.round(Math.sin(angle) * BURST_DISTANCE),
  };
});

/**
 * Eight yellow dots burst outward and fade, for resolving a Needs attention entry (motion spec #5).
 * Decorative only; renders nothing under reduced motion.
 */
export function Confetti({ trigger, className }: ConfettiProps) {
  const reduced = useReducedMotion();
  if (reduced || !trigger) return null;

  return (
    <span
      key={String(trigger)}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 grid place-items-center', className)}
    >
      {DOTS.map((dot) => (
        <motion.span
          key={dot.id}
          className="col-start-1 row-start-1 size-1.5 rounded-full bg-brand"
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={{ x: dot.x, y: dot.y, scale: END_SCALE, opacity: 0 }}
          transition={{ duration: toSeconds(DURATION_BURST), ease: EASE_OUT_POINTS }}
        />
      ))}
    </span>
  );
}
