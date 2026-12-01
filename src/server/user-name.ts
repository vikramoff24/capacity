import { currentUser } from '@clerk/nextjs/server';

import { logger } from '@/lib/logger';

/**
 * The signed-in user's first name for the Overview greeting ("Good morning, Vikram"), or null when Clerk has
 * none. A failure only costs the name, never the page. Mock mode (Task 11) returns the seeded user's name.
 */
export async function currentUserFirstName(): Promise<string | null> {
  try {
    const user = await currentUser();
    const name = user?.firstName?.trim();
    return name ? name : null;
  } catch (error) {
    logger.warn('user.name.failed', { error });
    return null;
  }
}
