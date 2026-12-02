'use client';

import dynamic from 'next/dynamic';

import { LeaveSkeleton } from './leave-skeleton';

/**
 * The Leave screen for the page: server-rendered as usual, its script loaded after the route's first-load JS
 * (engineering standards § 5: ≤ 200 KB; the URL state library and the screen's copy are not part of it).
 */
export const LazyLeaveScreen = dynamic(() => import('./leave-screen').then((mod) => mod.LeaveScreen), {
  loading: () => <LeaveSkeleton />,
});
