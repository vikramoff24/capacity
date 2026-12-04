import { buildOverviewView, type OverviewParams, type OverviewView } from '@/features/overview';

import { teamData, type ViewContext } from './team-loader';

/**
 * The Overview loader on its own, for the page to prefetch with. Pages import their loader from a file
 * like this, not from `view-loaders.ts`: that module imports every feature, and any `'use client'` hook a
 * page's server graph reaches is bundled into that page's first-load JS.
 */
export const loadOverviewView = async (ctx: ViewContext, params: OverviewParams): Promise<OverviewView> =>
  buildOverviewView(await teamData(ctx, params), params);
