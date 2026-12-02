import { buildPeopleView, type PeopleView } from '@/features/people';

import { teamData, type TeamParam, type ViewContext } from './team-loader';

/** The People loader on its own (see `overview-loader.ts` for why pages import per-view loaders). */
export const loadPeopleView = async (ctx: ViewContext, params: TeamParam): Promise<PeopleView> =>
  buildPeopleView(await teamData(ctx, params));
