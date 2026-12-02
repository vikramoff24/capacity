import { SEED } from '@/db/seed-constants';
import { logger } from '@/lib/logger';
import { isMockMode } from '@/mocks/mode';

/**
 * The signed-in user's first name for the Overview greeting ("Good morning, Vikram"), or null when Clerk has
 * none. A failure only costs the name, never the page. Mock mode returns the seeded lead's name and never
 * loads Clerk.
 */
export async function currentUserFirstName(): Promise<string | null> {
  if (isMockMode()) return SEED.userName;
  try {
    const { currentUser } = await import('@clerk/nextjs/server');
    const user = await currentUser();
    const name = user?.firstName?.trim();
    return name ? name : null;
  } catch (error) {
    logger.warn('user.name.failed', { error });
    return null;
  }
}
