/**
 * Runs once when the Next.js server starts (the file name is fixed by Next.js). In mock mode it starts MSW in the
 * Node.js server process, so Azure DevOps is simulated (plan, Task 11). Live mode does nothing here.
 * The imports sit inside the `NEXT_RUNTIME` check so the edge build drops them (Next.js inlines the value).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PUBLIC_APP_MODE === 'mock') {
    const { startMockServer } = await import('@/mocks/node');
    startMockServer();
  }
}
