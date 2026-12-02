'use client';

import dynamic from 'next/dynamic';

/** Toasts rise from the bottom (motion spec #10), above the phone's bottom nav. Loaded lazily: no first-load cost. */
const Toaster = dynamic(() => import('./ui/sonner').then((mod) => mod.Toaster), { ssr: false });

const ABOVE_BOTTOM_NAV_PX = 96;

export function LazyToaster() {
  return <Toaster position="bottom-center" mobileOffset={{ bottom: ABOVE_BOTTOM_NAV_PX }} />;
}
