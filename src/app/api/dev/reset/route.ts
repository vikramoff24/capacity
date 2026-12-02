import { isMockMode } from '@/mocks/mode';
import { devRouteNotFound } from '@/server/dev-route';

/**
 * `POST /api/dev/reset` (mock mode only; 404 in live mode): reseeds the in-memory database with the November
 * fixture and puts the simulated Azure DevOps back to its seeded tickets.
 */
export async function POST(): Promise<Response> {
  if (!isMockMode()) return devRouteNotFound();
  const [{ resetMockDb }, { resetMockAdo }] = await Promise.all([
    import('@/mocks/mock-db'),
    import('@/mocks/mock-ado'),
  ]);
  resetMockAdo();
  await resetMockDb();
  return Response.json({ ok: true });
}
