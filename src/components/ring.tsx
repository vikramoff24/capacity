'use client';

import { motion } from 'motion/react';

import { CountUp } from '@/components/count-up';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatPercent } from '@/lib/format';
import {
  DURATION_RING,
  DURATION_TICK_OFFSET,
  DURATION_TICK_PULSE,
  EASE_OUT_POINTS,
  toSeconds,
} from '@/lib/motion';

interface RingProps {
  /** Ratio 0..1; the arc is clamped to a full circle, the number is not. */
  value: number;
  /** Status line under the number, e.g. "Tight · 16 / 17 days". */
  label: string;
  /** Full description for screen readers; defaults to "{value%} · {label}". */
  'aria-label'?: string;
  className?: string;
}

/* Geometry of the canvas "Capacity this week" ring, in its 200 × 200 viewBox. */
const VIEWBOX = 200;
const CENTER = VIEWBOX / 2;
const ARC_RADIUS = 66;
const ARC_WIDTH = 14;
const TICK_COUNT = 60;
const TICK_INNER = 84;
const TICK_OUTER = 90;
const TICK_OUTER_NEAR = 96;
const TICK_WIDTH = 1.5;
/** Ticks within this many steps of the arc's end lengthen and pulse in a wave. */
const TICK_WAVE_REACH = 5;
const TICK_OPACITY_REST = 0.35;
const TICK_OPACITY_PEAK = 1;
const TICK_PULSE = [TICK_OPACITY_REST, TICK_OPACITY_PEAK, TICK_OPACITY_REST];
const PERCENT = 100;
/** Tick coordinates are rounded to this many decimals: Node and the browser disagree in the last digits of
 * `Math.cos`/`Math.sin`, which made the server's SVG differ from the client's (a hydration mismatch). */
const COORD_DECIMALS = 3;
const COORD_SCALE = 10 ** COORD_DECIMALS;
const coord = (n: number): number => Math.round(n * COORD_SCALE) / COORD_SCALE;

interface Tick {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  near: boolean;
}

function ticksFor(value: number): Tick[] {
  const head = Math.round(TICK_COUNT * value);
  return Array.from({ length: TICK_COUNT }, (_, k) => {
    const angle = (k / TICK_COUNT) * 2 * Math.PI - Math.PI / 2;
    const near = Math.abs(k - head) < TICK_WAVE_REACH;
    const outer = near ? TICK_OUTER_NEAR : TICK_OUTER;
    return {
      id: k,
      x1: coord(CENTER + TICK_INNER * Math.cos(angle)),
      y1: coord(CENTER + TICK_INNER * Math.sin(angle)),
      x2: coord(CENTER + outer * Math.cos(angle)),
      y2: coord(CENTER + outer * Math.sin(angle)),
      near,
    };
  });
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/**
 * Progress ring (Capacity this week): the arc draws to `value`, ticks near its end pulse in a wave
 * and the percentage counts up (motion spec #4). Reduced motion shows the final state at once.
 */
export function Ring({ value, label, 'aria-label': ariaLabel, className }: RingProps) {
  const reduced = useReducedMotion();
  const arc = clamp01(value);
  const ticks = ticksFor(arc);

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? `${formatPercent(value)} · ${label}`}
      className={cn('relative mx-auto aspect-square w-full max-w-50', className)}
    >
      <svg viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} className="block size-full" aria-hidden="true">
        {ticks.map((tick) => {
          const pulses = tick.near && !reduced;
          return (
            <motion.line
              key={tick.id}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              className="stroke-foreground"
              strokeWidth={TICK_WIDTH}
              initial={{ opacity: tick.near ? TICK_OPACITY_PEAK : TICK_OPACITY_REST }}
              // Reduced motion animates to a fixed opacity with no repeat: `undefined` would leave a pulse that
              // started before the preference was known (server render, first paint) running forever (QA-12).
              animate={{ opacity: pulses ? TICK_PULSE : tick.near ? TICK_OPACITY_PEAK : TICK_OPACITY_REST }}
              transition={
                pulses
                  ? {
                      duration: toSeconds(DURATION_TICK_PULSE),
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: toSeconds((tick.id % TICK_WAVE_REACH) * DURATION_TICK_OFFSET),
                    }
                  : { duration: 0 }
              }
            />
          );
        })}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={ARC_RADIUS}
          fill="none"
          strokeWidth={ARC_WIDTH}
          className="stroke-muted"
        />
        {reduced ? (
          arc > 0 && (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={ARC_RADIUS}
              fill="none"
              strokeWidth={ARC_WIDTH}
              strokeLinecap="round"
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              pathLength={1}
              strokeDasharray={`${arc} 1`}
              className="stroke-brand"
            />
          )
        ) : (
          <motion.circle
            cx={CENTER}
            cy={CENTER}
            r={ARC_RADIUS}
            fill="none"
            strokeWidth={ARC_WIDTH}
            strokeLinecap="round"
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            className="stroke-brand"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: arc }}
            transition={{ duration: toSeconds(DURATION_RING), ease: EASE_OUT_POINTS }}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center" aria-hidden="true">
        <div>
          <CountUp
            value={Math.round(value * PERCENT)}
            suffix="%"
            className="text-4xl font-light tracking-tight"
          />
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
        </div>
      </div>
    </div>
  );
}
