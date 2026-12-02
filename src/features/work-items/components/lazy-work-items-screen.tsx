'use client';

import dynamic from 'next/dynamic';

import { Skeleton } from '@/components/ui/skeleton';

/**
 * The Work items screen for the page: server-rendered as usual, its script loaded after the route's first-load
 * JS (engineering standards § 5: ≤ 200 KB; the table, panel, forms and URL state are not part of it).
 */
export const LazyWorkItemsScreen = dynamic(
  () => import('./work-items-screen').then((mod) => mod.WorkItemsScreen),
  { loading: () => <Skeleton className="h-96 w-full rounded-card bg-muted" /> },
);
