'use client';

import { lazy, Suspense, useEffect, useState } from 'react';

const Placeholder = () => (
  <div aria-hidden="true" className="size-11 shrink-0 rounded-full bg-card shadow-card" />
);

/**
 * Loads Clerk's `<UserButton />` in its own client chunk after mount so live routes stay within the
 * first-load JS budget, while reserving the 44px slot (CLS = 0). Written against `process.env.NEXT_PUBLIC_APP_MODE`
 * directly (like `MockProvider`) so mock builds inline `'mock'` and drop the Clerk import completely.
 */
const ClientUserMenu =
  process.env.NEXT_PUBLIC_APP_MODE === 'mock'
    ? null
    : lazy(() => import('./user-menu').then((mod) => ({ default: mod.UserMenu })));

/** Signed-in user menu in live mode; renders nothing in mock mode where `<ClerkProvider>` is absent. */
export function LazyUserMenu() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (process.env.NEXT_PUBLIC_APP_MODE === 'mock' || !ClientUserMenu) return null;
  if (!mounted) return <Placeholder />;
  return (
    <Suspense fallback={<Placeholder />}>
      <ClientUserMenu />
    </Suspense>
  );
}
