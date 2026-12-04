'use client';

import dynamic from 'next/dynamic';

import { Skeleton } from '@/components/ui/skeleton';

/**
 * First-team setup screen for `/onboarding/team`: server-rendered as usual, its form and validation scripts
 * loaded after first-load JS (engineering standards § 5: <= 200 KB).
 */
export const LazyFirstTeamSetupScreen = dynamic(
  () => import('./first-team-setup-screen').then((mod) => mod.FirstTeamSetupScreen),
  { loading: () => <Skeleton className="h-96 w-full max-w-xl rounded-card bg-muted" /> },
);
