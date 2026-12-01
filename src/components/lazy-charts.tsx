'use client';

import dynamic from 'next/dynamic';

/**
 * Charts and confetti load lazily (docs/react-coding-standards.md § 4, engineering standards § 5): each is its
 * own chunk, so the Radix tooltip and the ring stay out of a page's first-load JS. The placeholders keep the
 * chart's size, so nothing shifts when it arrives. Screens use these; tests may use the eager components.
 */
export const LazyBars = dynamic(() => import('./bars').then((mod) => mod.Bars), {
  loading: () => <div aria-hidden="true" className="h-38" />,
});

export const LazyRing = dynamic(() => import('./ring').then((mod) => mod.Ring), {
  loading: () => <div aria-hidden="true" className="mx-auto aspect-square w-full max-w-50" />,
});

export const LazyConfetti = dynamic(() => import('./confetti').then((mod) => mod.Confetti));
