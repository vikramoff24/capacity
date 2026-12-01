import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb } from '@/db/client';
import { workItems } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { updateWorkItem } from '@/features/work-items';
import { isoDateSchema } from '@/lib/view-schemas';
import { isMockMode } from '@/mocks/mode';
import { requireOrg } from '@/server/auth';
import { devRouteNotFound, errorResponse, type IdRouteContext, parseBody } from '@/server/dev-route';

const datesSchema = z
  .object({ start: isoDateSchema.nullable().optional(), end: isoDateSchema.nullable().optional() })
  .strict();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The work item's id for an app id or an Azure DevOps id (`98324`), within the organisation. */
async function findWorkItemId(orgId: string, id: string): Promise<string | undefined> {
  const where = UUID.test(id) ? eq(workItems.id, id) : eq(workItems.externalId, id);
  const [row] = await scoped(orgId, getDb()).select(workItems, where);
  return row?.id;
}

/**
 * `POST /api/dev/work-items/:id` (mock mode only; 404 in live mode): moves a work item's dates through the real
 * `updateWorkItem` action, so e2e tests can nudge an item before the screens that do it exist. `:id` is the
 * app's id or the Azure DevOps id.
 */
export async function POST(request: Request, { params }: IdRouteContext): Promise<Response> {
  if (!isMockMode()) return devRouteNotFound();
  const body = await parseBody(request, datesSchema);
  if (!body.ok) return body.response;
  const { orgId } = await requireOrg();
  const workItemId = await findWorkItemId(orgId, (await params).id);
  if (!workItemId) return errorResponse('NOT_FOUND', 'There is no work item with that id.');
  const result = await updateWorkItem({ id: workItemId, ...body.data });
  if (!result.ok) return errorResponse(result.code, result.message);
  return Response.json(result.data);
}
