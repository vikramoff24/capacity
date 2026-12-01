/**
 * Allocation % → the 0–100+ scale. A cell formatted as a percentage holds a fraction (0.5 shows as
 * 50%), so it is × 100. Otherwise a number or text up to 1 is read as a fraction (0.5 → 50, 1 → 100)
 * and anything above 1 as a percentage already (50 → 50); text ending in `%` is a percentage.
 * Blank or unreadable → null (no pinned %).
 */
import type { Scalar } from './cells';

const PERCENT = 100;
const FRACTION_MAX = 1;
const PERCENT_TEXT = /^(\d+(?:\.\d+)?)\s*(%?)$/;

const round2 = (n: number): number => Math.round(n * PERCENT) / PERCENT;

const scale = (n: number, isFraction: boolean): number => round2(isFraction ? n * PERCENT : n);

export function readPercent(value: Scalar, numFmt: string | undefined): number | null {
  if (typeof value === 'number') return scale(value, (numFmt ?? '').includes('%') || value <= FRACTION_MAX);
  if (typeof value !== 'string') return null;
  const match = PERCENT_TEXT.exec(value.trim());
  if (!match) return null;
  const n = Number(match[1]);
  return scale(n, match[2] !== '%' && n <= FRACTION_MAX);
}
