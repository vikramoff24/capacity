/**
 * Mock e2e global setup: the dev server compiles each route on its first request, which can take longer than an
 * assertion waits. Request every page and API route once (after Playwright has started the server) so tests
 * start against compiled routes.
 */
const PORT = 3101;
const ROUTES = [
  '/',
  '/leave',
  '/reports',
  '/settings',
  '/settings/import',
  '/api/v1/overview',
  '/api/v1/leave',
  '/api/v1/reports',
  '/api/v1/settings',
  '/api/v1/people',
  '/api/v1/work-items?tab=scheduled',
  '/api/v1/reports/export?format=csv',
];

export default async function warmUp(): Promise<void> {
  for (const route of ROUTES) {
    await fetch(`http://localhost:${PORT}${route}`).catch(() => undefined);
  }
}
