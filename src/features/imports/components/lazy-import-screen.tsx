'use client';

import { lazy, Suspense } from 'react';

import { PanelSkeleton } from '@/components/panel-card';

const ClientImportScreen = lazy(() =>
  import('./import-screen').then((mod) => ({ default: mod.ImportScreen })),
);

/**
 * The Import screen loads lazily (engineering standards § 5: ≤ 200 KB first-load JS per route): its form, zod
 * schema and toasts stay out of the page's first load. Uses native `React.lazy` + `<Suspense>` rather than
 * `next/dynamic` so server `PreloadChunks` nodes do not shift `useId()` during React 19 hydration (#9).
 */
export function LazyImportScreen() {
  return (
    <Suspense fallback={<PanelSkeleton className="h-80 max-w-2xl" />}>
      <ClientImportScreen />
    </Suspense>
  );
}
