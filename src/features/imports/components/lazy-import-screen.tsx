'use client';

import dynamic from 'next/dynamic';

import { PanelSkeleton } from '@/components/panel-card';

/**
 * The Import screen loads lazily (engineering standards § 5: ≤ 200 KB first-load JS per route): its form, zod
 * schema and toasts are not part of the page's first load.
 */
export const LazyImportScreen = dynamic(() => import('./import-screen').then((mod) => mod.ImportScreen), {
  loading: () => <PanelSkeleton className="h-80 max-w-2xl" />,
});
