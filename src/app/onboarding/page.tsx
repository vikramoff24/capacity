import { ThemedCreateOrganization } from '@/components/themed-create-organization';

/**
 * Rendered per request, never prerendered: a mock-mode build has no `<ClerkProvider>`, so prerendering Clerk's
 * form would fail the build (the middleware sends mock mode home from here anyway).
 */
export const dynamic = 'force-dynamic';

export default function OnboardingPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-gap p-page">
      <h1 className="text-2xl font-normal">Create your team</h1>
      <p className="text-sm text-muted-foreground">Name your team to start planning its capacity.</p>
      <ThemedCreateOrganization />
    </main>
  );
}
