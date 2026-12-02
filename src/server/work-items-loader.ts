import { resolveTeam } from '@/db/load-input';
import { scoped } from '@/db/scoped';
import { buildWorkItemsView, type WorkItemsParams, type WorkItemsView } from '@/features/work-items';
import { findConnection } from '@/integrations/azure-devops/connection-store';

import { teamData, type ViewContext } from './team-loader';

const MS_PER_MINUTE = 60_000;

/** Whole minutes since the team's last successful Azure DevOps sync, or `null` when it never synced. */
async function syncedMinutesAgo(ctx: ViewContext, teamId: string, now: Date): Promise<number | null> {
  const connection = await findConnection(scoped(ctx.orgId, ctx.db), teamId);
  const last = connection?.lastSuccessAt;
  if (!last) return null;
  return Math.max(0, Math.floor((now.getTime() - last.getTime()) / MS_PER_MINUTE));
}

/**
 * The Work items loader on its own (see `overview-loader.ts` for why pages import per-view loaders): the
 * view for one tab plus the "synced {n} min ago" figure from the team's Azure DevOps connection.
 */
export async function loadWorkItemsView(ctx: ViewContext, params: WorkItemsParams): Promise<WorkItemsView> {
  const team = await resolveTeam(ctx.db, ctx.orgId, params.team);
  const [data, minutes] = await Promise.all([
    teamData(ctx, { team: team.id }),
    syncedMinutesAgo(ctx, team.id, new Date()),
  ]);
  return buildWorkItemsView(data, params.tab, { syncedMinutesAgo: minutes });
}
