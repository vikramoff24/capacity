import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { MockProvider } from '@/components/mock-provider';
import { QueryProvider } from '@/components/query-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { clerkAppearance } from '@/lib/clerk-appearance';
import { isMockMode } from '@/mocks/mode';

import './globals.css';

/**
 * Outfit 300/400/500/600, self-hosted from the exact-pinned `@fontsource/outfit` (Latin files; next/font
 * needs literal paths), so the build makes no network request for fonts (Google Fonts downloads failed CI
 * builds twice). Same `--font-outfit` variable and weights as before.
 */
const outfit = localFont({
  src: [
    {
      path: '../../node_modules/@fontsource/outfit/files/outfit-latin-300-normal.woff2',
      weight: '300',
      style: 'normal',
    },
    {
      path: '../../node_modules/@fontsource/outfit/files/outfit-latin-400-normal.woff2',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../node_modules/@fontsource/outfit/files/outfit-latin-500-normal.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: '../../node_modules/@fontsource/outfit/files/outfit-latin-600-normal.woff2',
      weight: '600',
      style: 'normal',
    },
  ],
  variable: '--font-outfit',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Capacity Planner',
  description: 'Day-level team capacity, leave and work planning',
};

/** In mock mode there is no Clerk: `<ClerkProvider>` is not rendered and the mock user is signed in. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const page = (
    <html lang="en" className={outfit.variable} suppressHydrationWarning>
      <body className="bg-background font-sans text-foreground antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <NuqsAdapter>
            <QueryProvider>
              <MockProvider>{children}</MockProvider>
            </QueryProvider>
          </NuqsAdapter>
        </ThemeProvider>
      </body>
    </html>
  );
  if (isMockMode()) return page;
  return <ClerkProvider appearance={clerkAppearance('light')}>{page}</ClerkProvider>;
}
