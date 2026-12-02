'use client';

import type { ReactNode } from 'react';

import { ReducedMotionProvider } from '@/hooks/use-reduced-motion';

/**
 * Hands the user's saved "Reduce motion" setting (read on the server) to every animated component below, and
 * marks the subtree so the CSS rule in globals.css stops entry animations even before hydration.
 */
export function ReducedMotionSetting({ value, children }: { value: boolean; children: ReactNode }) {
  return (
    <ReducedMotionProvider value={value}>
      <div className="contents" data-reduce-motion={value ? '' : undefined}>
        {children}
      </div>
    </ReducedMotionProvider>
  );
}
