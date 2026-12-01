/** Motion durations (ms) and easings from design/tokens.json; use these, never literal timings. */
import { EASE_COUNT, EASE_OUT, EASE_POP } from '@/lib/tokens.generated';

export {
  DURATION_BARS,
  DURATION_BASE,
  DURATION_BURST,
  DURATION_COUNT_UP,
  DURATION_FAST,
  DURATION_POP,
  DURATION_RING,
  DURATION_SLOW,
  DURATION_TICK_OFFSET,
  DURATION_TICK_PULSE,
  EASE_COUNT,
  EASE_OUT,
  EASE_POP,
} from '@/lib/tokens.generated';

/** The four control points of a CSS cubic-bezier, the form the `motion` library takes. */
export type BezierPoints = [number, number, number, number];

const MS_PER_SECOND = 1000;

/** Returns the control points of a `cubic-bezier(a, b, c, d)` string; throws on anything else. */
export function bezierPoints(css: string): BezierPoints {
  const [a, b, c, d, ...rest] = (css.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  if (a === undefined || b === undefined || c === undefined || d === undefined || rest.length > 0) {
    throw new RangeError(`Not a cubic-bezier: ${css}`);
  }
  return [a, b, c, d];
}

/** Converts a token duration (ms) to the seconds `motion` expects. */
export const toSeconds = (ms: number): number => ms / MS_PER_SECOND;

export const EASE_OUT_POINTS = bezierPoints(EASE_OUT);
export const EASE_POP_POINTS = bezierPoints(EASE_POP);
export const EASE_COUNT_POINTS = bezierPoints(EASE_COUNT);
