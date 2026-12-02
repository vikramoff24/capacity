'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';

import { useMediaQuery } from '@/hooks/use-media-query';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

/** The in-app "Reduce motion" setting (Settings, Task 17). Off until a provider says otherwise. */
const ReducedMotionSettingContext = createContext(false);

/** Provides the in-app "Reduce motion" setting to every animated component below it. */
export const ReducedMotionProvider = ReducedMotionSettingContext.Provider;

/** The attribute the app layout (a server component) sets when the signed-in user turned Reduce motion on. */
export const REDUCE_MOTION_ATTRIBUTE = 'data-reduce-motion';

const noSubscription = () => () => undefined;
const savedSettingOn = () => document.querySelector(`[${REDUCE_MOTION_ATTRIBUTE}]`) !== null;
const offOnServer = () => false;

/**
 * Returns true when animations must be skipped: the in-app setting (argument, else context, else the
 * layout's `data-reduce-motion` mark) is on OR the operating system asks for `prefers-reduced-motion: reduce`.
 */
export function useReducedMotion(setting?: boolean): boolean {
  const fromContext = useContext(ReducedMotionSettingContext);
  const fromLayout = useSyncExternalStore(noSubscription, savedSettingOn, offOnServer);
  const prefersReduced = useMediaQuery(REDUCED_MOTION_MEDIA_QUERY);
  return (setting ?? (fromContext || fromLayout)) || prefersReduced;
}
