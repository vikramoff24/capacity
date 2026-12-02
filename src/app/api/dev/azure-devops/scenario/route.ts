import { z } from 'zod';

import { isMockMode } from '@/mocks/mode';
import { devRouteNotFound, errorResponse, parseBody } from '@/server/dev-route';

const scenarioBodySchema = z.object({ scenario: z.string().min(1) }).strict();

/**
 * `POST /api/dev/azure-devops/scenario` `{ scenario }` (mock mode only; 404 in live mode): how the simulated
 * Azure DevOps answers from now on (`ado-ok`, `ado-unauthorized`, `ado-rate-limited`, `ado-down`), so tests
 * and demos can revoke the token and watch Settings turn to "Sync stopped". `POST /api/dev/reset` restores `ado-ok`.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isMockMode()) return devRouteNotFound();
  const body = await parseBody(request, scenarioBodySchema);
  if (!body.ok) return body.response;
  const [{ ADO_SCENARIOS }, { getMockAdo }] = await Promise.all([
    import('@/mocks/azure-devops/handlers'),
    import('@/mocks/mock-ado'),
  ]);
  const scenario = ADO_SCENARIOS.find((s) => s === body.data.scenario);
  if (!scenario) return errorResponse('INVALID_INPUT', `Use one of: ${ADO_SCENARIOS.join(', ')}.`);
  getMockAdo().scenario = scenario;
  return Response.json({ scenario });
}
