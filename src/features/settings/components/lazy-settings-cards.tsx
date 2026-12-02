'use client';

import dynamic from 'next/dynamic';

import { PanelSkeleton } from '@/components/panel-card';

/**
 * The Settings cards load lazily (engineering standards § 5: ≤ 200 KB first-load JS per route): their forms,
 * zod schemas, dialog and toasts stay out of the page's first load. Each placeholder keeps the card's place.
 */
const placeholder = () => <PanelSkeleton className="h-72" />;

export const LazyTeamCard = dynamic(() => import('./team-card').then((mod) => mod.TeamCard), {
  loading: placeholder,
});

export const LazyAzureDevOpsCard = dynamic(
  () => import('./azure-devops-card').then((mod) => mod.AzureDevOpsCard),
  { loading: placeholder },
);

export const LazyStateMappingTable = dynamic(
  () => import('./state-mapping-table').then((mod) => mod.StateMappingTable),
  { loading: placeholder },
);

export const LazyAppearanceCard = dynamic(
  () => import('./appearance-card').then((mod) => mod.AppearanceCard),
  { loading: placeholder },
);
