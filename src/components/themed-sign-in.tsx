'use client';

import { SignIn } from '@clerk/nextjs';

import { useClerkAppearance } from '@/hooks/use-clerk-appearance';

/** Clerk's sign-in form, themed to match the app's light or dark mode. */
export function ThemedSignIn() {
  return <SignIn appearance={useClerkAppearance()} />;
}
