'use client';

import { createContext, useContext } from 'react';

import { useMediaQuery } from '@/hooks/use-media-query';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

/** The in-app "Reduce motion" setting (Settings, Task 17). Off until a provider says otherwise. */
const ReducedMotionSettingContext = createContext(false);

/** Provides the in-app "Reduce motion" setting to every animated component below it. */
export const ReducedMotionProvider = ReducedMotionSettingContext.Provider;

/**
 * Returns true when animations must be skipped: the in-app setting (argument, else context) is on
 * OR the operating system asks for `prefers-reduced-motion: reduce`.
 */
export function useReducedMotion(setting?: boolean): boolean {
  const fromContext = useContext(ReducedMotionSettingContext);
  const prefersReduced = useMediaQuery(REDUCED_MOTION_MEDIA_QUERY);
  return (setting ?? fromContext) || prefersReduced;
}
