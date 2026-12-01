'use client';

import { useTheme } from 'next-themes';

import { clerkAppearance } from '@/lib/clerk-appearance';

/** Clerk appearance for the theme currently shown (light until next-themes has resolved it). */
export function useClerkAppearance() {
  const { resolvedTheme } = useTheme();
  return clerkAppearance(resolvedTheme === 'dark' ? 'dark' : 'light');
}
