import { ThemeToggle } from '@/components/theme-toggle';

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col gap-gap p-page">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-normal">Capacity Planner</h1>
        <ThemeToggle />
      </header>
    </main>
  );
}
