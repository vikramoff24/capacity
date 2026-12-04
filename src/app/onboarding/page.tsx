import { LazyUserMenu } from '@/components/lazy-user-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { ThemedCreateOrganization } from '@/components/themed-create-organization';
import { isMockMode } from '@/mocks/mode';

const BRAND = 'Capacity';

/**
 * Rendered per request, never prerendered: a mock-mode build has no `<ClerkProvider>`, so prerendering Clerk's
 * form would fail the build (the middleware sends mock mode home from here anyway).
 */
export const dynamic = 'force-dynamic';

export default function OnboardingPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-340 flex-col gap-5 p-page">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-h-11 items-center gap-2 rounded-pill bg-card py-2 pr-4 pl-3 text-sm font-medium shadow-card">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
          {BRAND}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!isMockMode() && <LazyUserMenu />}
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-gap">
        <h1 className="text-2xl font-normal">Create your team</h1>
        <p className="text-sm text-muted-foreground">Name your team to start planning its capacity.</p>
        <ThemedCreateOrganization />
      </main>
    </div>
  );
}
