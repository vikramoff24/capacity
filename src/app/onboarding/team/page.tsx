import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { LazyUserMenu } from '@/components/lazy-user-menu';
import { getDb } from '@/db/client';
import { findFirstTeam } from '@/db/load-input';
import { LazyFirstTeamSetupScreen, ONBOARDING_COPY } from '@/features/onboarding';
import { isMockMode } from '@/mocks/mode';
import { requireOrg } from '@/server/auth';

/**
 * Rendered per request, never prerendered: live-mode onboarding checks the database for an existing team,
 * while mock mode redirects home via middleware.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Set up your team · Capacity Planner' };

export default async function TeamSetupPage() {
  const { orgId } = await requireOrg();
  if (await findFirstTeam(getDb(), orgId)) redirect('/');

  return (
    <div className="mx-auto flex min-h-dvh max-w-340 flex-col gap-5 p-page">
      <header className="flex items-center justify-between gap-3">
        <span className="flex min-h-11 items-center gap-2 rounded-pill bg-card py-2 pr-4 pl-3 text-sm font-medium shadow-card">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
          {ONBOARDING_COPY.brand}
        </span>
        {!isMockMode() && <LazyUserMenu />}
      </header>
      <main className="flex flex-1 flex-col items-center justify-center py-4">
        <LazyFirstTeamSetupScreen />
      </main>
    </div>
  );
}
