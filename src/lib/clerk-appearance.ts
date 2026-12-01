import { dark } from '@clerk/ui/themes';

import { COLORS, FONT_FAMILY } from '@/lib/tokens.generated';

export type ResolvedTheme = 'light' | 'dark';

const CLERK_BORDER_RADIUS = '1rem';
const CLERK_FONT_FAMILY = `var(--font-outfit), ${FONT_FAMILY}, sans-serif`;

/** Clerk `appearance` matching the design tokens; uses Clerk's dark base theme when the resolved theme is dark. */
export function clerkAppearance(theme: ResolvedTheme) {
  return {
    ...(theme === 'dark' ? { theme: dark } : {}),
    variables: {
      colorPrimary: COLORS.foreground[theme],
      colorBackground: COLORS.card[theme],
      colorForeground: COLORS.foreground[theme],
      colorMutedForeground: COLORS['muted-foreground'][theme],
      borderRadius: CLERK_BORDER_RADIUS,
      fontFamily: CLERK_FONT_FAMILY,
    },
  };
}
