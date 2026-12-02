'use client';

import dynamic from 'next/dynamic';

import { ReportsSkeleton } from './reports-skeleton';

/**
 * The Reports screen for the page: server-rendered as usual, its script loaded after the route's first-load JS
 * (engineering standards § 5: ≤ 200 KB; the URL state library and the screen's copy are not part of it).
 */
export const LazyReportsScreen = dynamic(() => import('./reports-screen').then((mod) => mod.ReportsScreen), {
  loading: () => <ReportsSkeleton />,
});
