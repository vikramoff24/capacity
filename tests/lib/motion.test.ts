import { describe, expect, it } from 'vitest';

import { MOBILE_BREAKPOINT_PX } from '@/lib/constants';
import { bezierPoints, EASE_POP_POINTS, toSeconds } from '@/lib/motion';

describe('motion helpers', () => {
  it('reads the control points of a cubic-bezier string', () => {
    expect(bezierPoints('cubic-bezier(0.3, 1.6, 0.5, 1)')).toEqual([0.3, 1.6, 0.5, 1]);
    expect(EASE_POP_POINTS).toEqual([0.3, 1.6, 0.5, 1]);
  });

  it('rejects anything that is not four numbers', () => {
    expect(() => bezierPoints('ease-out')).toThrow(RangeError);
    expect(() => bezierPoints('cubic-bezier(1, 2, 3, 4, 5)')).toThrow(RangeError);
  });

  it('converts token milliseconds to seconds', () => {
    expect(toSeconds(1250)).toBe(1.25);
  });

  it('takes the mobile breakpoint from the design tokens', () => {
    expect(MOBILE_BREAKPOINT_PX).toBe(820);
  });
});
