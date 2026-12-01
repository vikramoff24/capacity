import { ThemedCreateOrganization } from '@/components/themed-create-organization';

export default function OnboardingPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-gap p-page">
      <h1 className="text-2xl font-normal">Create your team</h1>
      <p className="text-muted-foreground text-sm">Name your team to start planning its capacity.</p>
      <ThemedCreateOrganization />
    </main>
  );
}
