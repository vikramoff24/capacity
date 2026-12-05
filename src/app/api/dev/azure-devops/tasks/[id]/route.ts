import { z } from 'zod';

import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { isoDateSchema } from '@/lib/view-schemas';
import { adoDate, adoIdentity } from '@/mocks/azure-devops/state';
import { isMockMode } from '@/mocks/mode';
import { devRouteNotFound, errorResponse, type IdRouteContext, parseBody } from '@/server/dev-route';

/** What can be changed on a simulated ticket; `null` clears the field. Dates are team-timezone `YYYY-MM-DD`. */
const ticketEditSchema = z
  .object({
    start: isoDateSchema.nullable().optional(),
    end: isoDateSchema.nullable().optional(),
    state: z.string().min(1).optional(),
    /** A display name (`Yasir`); the address is `yasir@example.com`, as in the seeded tickets. */
    assignee: z.string().min(1).nullable().optional(),
    /** Hours. */
    remainingWork: z.number().nonnegative().nullable().optional(),
  })
  .strict();

type TicketEdit = z.output<typeof ticketEditSchema>;

const orNull = <T, R>(value: T | null, map: (v: T) => R): R | null => (value === null ? null : map(value));

/** The Azure DevOps fields an edit sets, only for the keys it names. */
function toFields(edit: TicketEdit): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  if (edit.start !== undefined) fields[DEFAULT_START_FIELD] = orNull(edit.start, adoDate);
  if (edit.end !== undefined) fields[DEFAULT_END_FIELD] = orNull(edit.end, adoDate);
  if (edit.state !== undefined) fields['System.State'] = edit.state;
  if (edit.assignee !== undefined) fields['System.AssignedTo'] = orNull(edit.assignee, adoIdentity);
  if (edit.remainingWork !== undefined)
    fields['Microsoft.VSTS.Scheduling.RemainingWork'] = edit.remainingWork;
  return fields;
}

/**
 * `POST /api/dev/azure-devops/tasks/:id` (mock mode only; 404 in live mode): edits a ticket in the simulated
 * Azure DevOps as someone there would (dates, state, assignee, remaining work), so tests and demos can
 * "change Azure DevOps" and watch the next sync pick it up.
 */
export async function POST(request: Request, { params }: IdRouteContext): Promise<Response> {
  if (!isMockMode()) return devRouteNotFound();
  const body = await parseBody(request, ticketEditSchema);
  if (!body.ok) return body.response;
  const { getMockAdo } = await import('@/mocks/mock-ado');
  const updated = getMockAdo().store.update(Number((await params).id), toFields(body.data));
  if (!updated) return errorResponse('NOT_FOUND', 'There is no simulated Azure DevOps ticket with that id.');
  return Response.json(updated);
}
