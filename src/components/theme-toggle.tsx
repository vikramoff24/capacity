'use client';

import { MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';

import { Button } from '@/components/ui/button';

/** Switches between the light and dark theme (the choice is remembered by next-themes). */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const handleClick = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');

  return (
    <Button
      variant="outline"
      size="icon"
      className="size-11 rounded-full"
      onClick={handleClick}
      aria-label="Toggle theme"
    >
      <SunIcon className="size-5 dark:hidden" aria-hidden />
      <MoonIcon className="hidden size-5 dark:block" aria-hidden />
    </Button>
  );
}
