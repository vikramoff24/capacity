'use client';

import { motion } from 'motion/react';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { DURATION_POP, EASE_POP_POINTS, toSeconds } from '@/lib/motion';

/** The active nav pill; it slides to the next active item with a slight overshoot (motion spec #9). */
export function NavPillIndicator({ place, className }: { place: 'top' | 'bottom'; className: string }) {
  const reduced = useReducedMotion();
  const transition = reduced ? { duration: 0 } : { duration: toSeconds(DURATION_POP), ease: EASE_POP_POINTS };
  return <motion.span layoutId={`nav-pill-${place}`} transition={transition} className={className} />;
}
