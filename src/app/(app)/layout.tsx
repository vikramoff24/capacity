import type { ReactNode } from 'react';

import Link from 'next/link';

import { LazyToaster } from '@/components/lazy-toaster';
import { LazyUserMenu } from '@/components/lazy-user-menu';
import { NavPills } from '@/components/nav-pills';
import { TeamProvider } from '@/components/team-provider';
import { CURRENT_TEAM } from '@/lib/query-keys';
import { isMockMode } from '@/mocks/mode';
import { loadReduceMotion } from '@/server/user-preferences';

const BRAND = 'Capacity';
const SKIP_LINK = 'Skip to content';
const MAIN_ID = 'main';
/** Keeps toasts above the floating bottom nav on phones. */
const TOAST_MOBILE_OFFSET = { bottom: 96 };

/**
 * The signed-in app shell (canvas "Overview — desktop" and "— mobile"): the brand pill, the top pill nav with
 * Settings and the theme toggle at or above the `app` breakpoint, and the floating bottom nav below it (the
 * page is padded at the bottom on phones so the nav never covers content). Every screen reads the team the
 * `<TeamProvider>` names (`current`: the organisation's first team, the only one in stage 1a), and the user's
 * saved Reduce motion setting turns off every animation below it.
 */
export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  const reduceMotion = await loadReduceMotion();
  return (
    <div className="contents" data-reduce-motion={reduceMotion ? '' : undefined}>
      <TeamProvider teamId={CURRENT_TEAM}>
        <a
          href={`#${MAIN_ID}`}
          className="sr-only rounded-pill bg-card px-4 py-2 shadow-card focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center"
        >
          {SKIP_LINK}
        </a>
        <div className="mx-auto flex min-h-dvh max-w-340 flex-col gap-5 p-page pb-28 app:pb-page">
          <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2 rounded-pill bg-card py-2 pr-4 pl-3 text-sm font-medium shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
              {BRAND}
            </Link>
            <NavPills userMenu={isMockMode() ? null : <LazyUserMenu />} />
          </header>
          <main id={MAIN_ID} className="flex-1">
            {children}
          </main>
        </div>
        <LazyToaster position="bottom-center" mobileOffset={TOAST_MOBILE_OFFSET} />
      </TeamProvider>
    </div>
  );
}
