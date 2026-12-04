'use client';

import { SignUp } from '@clerk/nextjs';

import { useClerkAppearance } from '@/hooks/use-clerk-appearance';

/** Clerk's sign-up form, themed to match the app's light or dark mode. */
export function ThemedSignUp() {
  return <SignUp appearance={useClerkAppearance()} />;
}
