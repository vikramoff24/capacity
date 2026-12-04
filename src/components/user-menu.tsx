'use client';

import { UserButton } from '@clerk/nextjs';

import { useClerkAppearance } from '@/hooks/use-clerk-appearance';

/** Clerk's signed-in user menu, themed and sized to a 44px touch target. */
export function UserMenu() {
  const appearance = useClerkAppearance();

  return (
    <div className="grid size-11 shrink-0 place-items-center">
      <UserButton
        appearance={{
          ...appearance,
          elements: {
            userButtonTrigger: 'size-11 rounded-full',
            userButtonAvatarBox: 'size-9',
          },
        }}
      />
    </div>
  );
}
