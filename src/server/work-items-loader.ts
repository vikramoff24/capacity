import { resolveTeam } from '@/db/load-input';
import { scoped } from '@/db/scoped';
import { buildWorkItemsView, type WorkItemsParams, type WorkItemsView } from '@/features/work-items';
import { findConnection } from '@/integrations/azure-devops/connection-store';

import { teamData, type ViewContext } from './team-loader';

const MS_PER_MINUTE = 60_000;

/** Connection flag and whole minutes since the last successful Azure DevOps sync. */
async function syncState(
  ctx: ViewContext,
  teamId: string,
  now: Date,
): Promise<{ isConnected: boolean; syncedMinutesAgo: number | null }> {
  const connection = await findConnection(scoped(ctx.orgId, ctx.db), teamId);
  if (!connection) return { isConnected: false, syncedMinutesAgo: null };
  const last = connection.lastSuccessAt;
  const syncedMinutesAgo = last
    ? Math.max(0, Math.floor((now.getTime() - last.getTime()) / MS_PER_MINUTE))
    : null;
  return { isConnected: true, syncedMinutesAgo };
}

/**
 * The Work items loader on its own (see `overview-loader.ts` for why pages import per-view loaders): the
 * view for one tab plus the "synced {n} min ago" and connection status from the team's Azure DevOps link.
 */
export async function loadWorkItemsView(ctx: ViewContext, params: WorkItemsParams): Promise<WorkItemsView> {
  const team = await resolveTeam(ctx.db, ctx.orgId, params.team);
  const [data, sync] = await Promise.all([teamData(ctx, { team: team.id }), syncState(ctx, team.id, new Date())]);
  return buildWorkItemsView(data, params.tab, sync);
}
