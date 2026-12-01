import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { MockProvider } from '@/components/mock-provider';
import { QueryProvider } from '@/components/query-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { clerkAppearance } from '@/lib/clerk-appearance';
import { isMockMode } from '@/mocks/mode';

import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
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
