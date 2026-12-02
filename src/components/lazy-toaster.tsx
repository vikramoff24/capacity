'use client';

import dynamic from 'next/dynamic';

/**
 * The sonner toaster, loaded after the page (its own chunk), so pages that never toast don't carry it in their
 * first-load JS. Toasts only follow a user action, by which time it has mounted.
 */
export const LazyToaster = dynamic(() => import('./ui/sonner').then((mod) => mod.Toaster), { ssr: false });
