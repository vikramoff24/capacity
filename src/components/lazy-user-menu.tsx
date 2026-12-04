'use client';

import dynamic from 'next/dynamic';

/**
 * Loads Clerk's `<UserButton />` in its own client chunk (`ssr: false`) so live routes stay within the
 * first-load JS budget, while reserving the 44px slot (CLS = 0). Written against `process.env.NEXT_PUBLIC_APP_MODE`
 * directly (like `MockProvider`) so mock builds inline `'mock'` and drop the Clerk import completely.
 */
const DynamicUserMenu =
  process.env.NEXT_PUBLIC_APP_MODE === 'mock'
    ? null
    : dynamic(() => import('./user-menu').then((mod) => mod.UserMenu), {
        ssr: false,
        loading: () => (
          <div aria-hidden="true" className="size-11 shrink-0 rounded-full bg-card shadow-card" />
        ),
      });

/** Signed-in user menu in live mode; renders nothing in mock mode where `<ClerkProvider>` is absent. */
export function LazyUserMenu() {
  if (process.env.NEXT_PUBLIC_APP_MODE === 'mock' || !DynamicUserMenu) return null;
  return <DynamicUserMenu />;
}
