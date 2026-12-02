'use client';

import type { ReactNode } from 'react';

import { ReducedMotionProvider } from '@/hooks/use-reduced-motion';

/** Hands the user's saved "Reduce motion" setting (read on the server) to every animated component below. */
export function ReducedMotionSetting({ value, children }: { value: boolean; children: ReactNode }) {
  return <ReducedMotionProvider value={value}>{children}</ReducedMotionProvider>;
}
