'use client';

import dynamic from 'next/dynamic';

import { PanelSkeleton } from '@/components/panel-card';

/**
 * The Leave screen's forms load lazily (engineering standards § 5: ≤ 200 KB first-load JS per route): react-hook-
 * form, zod, the sheet and the toasts stay out of the page's first load. The placeholders keep the layout.
 */
export const LazyAddLeave = dynamic(() => import('./add-leave').then((mod) => mod.AddLeave), {
  loading: () => <PanelSkeleton className="h-130 max-app:hidden app:w-80 app:flex-none" />,
});

export const LazyHolidaysCard = dynamic(() => import('./holidays-card').then((mod) => mod.HolidaysCard), {
  loading: () => <PanelSkeleton className="h-56" />,
});

/** "Who's away" (the month table): server-rendered, its script loaded after the page's first load. */
export const LazyLeaveStrip = dynamic(() => import('./leave-strip').then((mod) => mod.LeaveStrip), {
  loading: () => <PanelSkeleton className="h-64" />,
});
